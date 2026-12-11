import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { CardList, type CardListProps } from './CardList';
import { setLocale } from '../../i18n';
import type { CardItem, CardList as CardListData, CardState } from '../../types';

const POR_VALIDAR: CardState = { label: 'Por validar', rank: 1 };
const EN_CURSO: CardState = { label: 'En progreso', rank: 2 };
const EN_REVISION: CardState = { label: 'En revisión', rank: 3 };
const COMPLETADA: CardState = { label: 'Completada', rank: 5 };
const TITULO_140 = 'Reporte de inventario sin recorte: '.padEnd(140, 'con todas sus palabras ');

function solicitud(key: string, state: CardState, title = `Título de ${key}`): CardItem {
  return { key, title, state, assignment: null, estimate: null };
}

const TARJETA: CardListData = {
  type: 'list',
  hasMore: false,
  states: [POR_VALIDAR, EN_CURSO, EN_REVISION, COMPLETADA],
  items: [
    solicitud('POL-1', EN_CURSO, TITULO_140),
    solicitud('POL-2', COMPLETADA, 'Completada corta'),
    solicitud('POL-3', POR_VALIDAR, 'Por validar corta'),
    solicitud('POL-4', EN_CURSO, 'Otra en curso'),
  ],
};

const TITULO_TODAS = 'Tus solicitudes más recientes';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let onPick: Mock<(key: string) => void>;

beforeEach(() => {
  setLocale('es');
  onPick = vi.fn<(key: string) => void>();
  host = document.createElement('div');
  document.body.appendChild(host);
  raiz = createRoot(host);
});

afterEach(() => {
  act(() => {
    raiz?.unmount();
  });
  raiz = null;
  host?.remove();
  host = null;
  vi.restoreAllMocks();
});

function montar(props: Partial<CardListProps> = {}): void {
  act(() => {
    raiz?.render(<CardList card={TARJETA} answered={false} sending={false} onPick={onPick} {...props} />);
  });
}

function filas(): HTMLButtonElement[] {
  return Array.from(host?.querySelectorAll<HTMLButtonElement>('.polo-card-row') ?? []);
}

function filaDe(clave: string): HTMLButtonElement | undefined {
  return filas().find((fila) => fila.querySelector('.polo-card-key')?.textContent === clave);
}

function boton(): HTMLButtonElement | null {
  return host?.querySelector<HTMLButtonElement>('.polo-card-filter-button') ?? null;
}

function opciones(): HTMLElement[] {
  return Array.from(host?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? []);
}

function opcion(etiqueta: string): HTMLElement | undefined {
  return opciones().find((elemento) => elemento.textContent?.includes(etiqueta));
}

function titulo(): string | null | undefined {
  return host?.querySelector('.polo-card-heading')?.textContent;
}

function pulsar(elemento: HTMLElement | null | undefined): void {
  expect(elemento).toBeTruthy();
  act(() => {
    elemento?.click();
  });
}

function abrirSelector(): void {
  const selector = boton();
  if (selector) pulsar(selector);
}

describe('CardList rows and groups', () => {
  it('shows the key and the full title of a 140-character title', () => {
    montar();
    const fila = filaDe('POL-1');
    expect(fila).toBeDefined();
    expect(fila?.querySelector('.polo-card-title')?.textContent).toBe(TITULO_140);
  });

  it('shows the groups in rank order with their counts and labels the group with the title', () => {
    montar();
    const etiquetas = Array.from(host?.querySelectorAll('.polo-card-group .polo-card-state') ?? []).map((nodo) => nodo.textContent);
    const cuentas = Array.from(host?.querySelectorAll('.polo-card-group .polo-card-count') ?? []).map((nodo) => nodo.textContent);
    expect(etiquetas).toEqual(['Por validar', 'En progreso', 'Completada']);
    expect(cuentas).toEqual(['1', '2', '1']);
    expect(host?.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe(TITULO_TODAS);
  });

  it('calls onPick once with the key when a row is tapped', () => {
    montar();
    pulsar(filaDe('POL-1') as HTMLButtonElement);
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith('POL-1');
  });

  it('disables the rows and ignores taps when the card is answered, but keeps the selector open-able', () => {
    montar({ answered: true });
    expect(filas()).toHaveLength(4);
    expect(filas().every((fila) => fila.getAttribute('aria-disabled') === 'true')).toBe(true);
    pulsar(filaDe('POL-1') as HTMLButtonElement);
    expect(onPick).not.toHaveBeenCalled();
    expect(boton()?.getAttribute('aria-disabled')).toBeNull();
    abrirSelector();
    expect(boton()?.getAttribute('aria-expanded')).toBe('true');
  });

  it('disables the rows and ignores taps while a message is being sent', () => {
    montar({ sending: true });
    expect(filas()).toHaveLength(4);
    expect(filas().every((fila) => fila.getAttribute('aria-disabled') === 'true')).toBe(true);
    pulsar(filaDe('POL-2') as HTMLButtonElement);
    expect(onPick).not.toHaveBeenCalled();
  });

  it('keeps the rows enabled when the card is neither answered nor sending', () => {
    montar();
    expect(filas()).toHaveLength(4);
    expect(filas().some((fila) => fila.getAttribute('aria-disabled') === 'true')).toBe(false);
  });

});

describe('CardList notes', () => {
  it('shows the has-more note only when the card has more items', () => {
    montar({ card: { ...TARJETA, hasMore: true } });
    expect(host?.textContent).toContain('Tienes más solicitudes; aquí ves las más recientes.');
  });

  it('shows no has-more note when the card has no more items', () => {
    montar();
    expect(host?.textContent).not.toContain('Tienes más solicitudes');
  });

  it('shows the empty-state text when the card has no items', () => {
    montar({ card: { type: 'list', items: [], hasMore: false, states: [POR_VALIDAR] } });
    expect(host?.textContent).toContain('No tienes solicitudes en este estado.');
  });
});

describe('CardList filter by state', () => {
  it('filters to one state without calling fetch or onPick and shows the filtered title', () => {
    const espiaFetch = vi.spyOn(globalThis, 'fetch');
    montar();
    abrirSelector();
    pulsar(opcion('En progreso') as HTMLElement);
    expect(espiaFetch).not.toHaveBeenCalled();
    expect(onPick).not.toHaveBeenCalled();
    expect(titulo()).toBe('En progreso · 2 solicitudes');
    expect(filas().map((fila) => fila.querySelector('.polo-card-key')?.textContent)).toEqual(['POL-1', 'POL-4']);
  });

  it('uses the singular title when the filtered state has one item', () => {
    montar();
    abrirSelector();
    pulsar(opcion('Completada') as HTMLElement);
    expect(titulo()).toBe('Completada · 1 solicitud');
  });

});

describe('CardList filter options', () => {
  it('keeps the options with zero items disabled and does not filter when they are tapped', () => {
    montar();
    abrirSelector();
    expect(opcion('En revisión')?.getAttribute('aria-disabled')).toBe('true');
    pulsar(opcion('En revisión') as HTMLElement);
    expect(titulo()).toBe(TITULO_TODAS);
    expect(filas()).toHaveLength(4);
  });

  it('brings every item back when Todas is chosen', () => {
    montar();
    abrirSelector();
    pulsar(opcion('En progreso') as HTMLElement);
    abrirSelector();
    pulsar(opcion('Todas') as HTMLElement);
    expect(titulo()).toBe(TITULO_TODAS);
    expect(filas()).toHaveLength(4);
  });

  it('derives the menu from the items when the card has no states', () => {
    montar({
      card: {
        type: 'list',
        hasMore: false,
        items: [solicitud('POL-1', POR_VALIDAR), solicitud('POL-2', EN_CURSO), solicitud('POL-3', COMPLETADA)],
      },
    });
    abrirSelector();
    expect(opciones()).toHaveLength(4);
    expect(opcion('Por validar')).toBeDefined();
    expect(opcion('En progreso')).toBeDefined();
    expect(opcion('Completada')).toBeDefined();
  });
});
