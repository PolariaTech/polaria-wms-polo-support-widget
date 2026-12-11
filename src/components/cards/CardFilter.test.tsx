import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { CardFilter, type CardFilterProps } from './CardFilter';
import { setLocale } from '../../i18n';
import type { CardState } from '../../types';

const POR_VALIDAR: CardState = { label: 'Por validar', rank: 1 };
const EN_CURSO: CardState = { label: 'En progreso', rank: 2 };
const EN_REVISION: CardState = { label: 'En revisión', rank: 3 };

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let onSelect: Mock<(rank: number | null) => void>;

beforeEach(() => {
  setLocale('es');
  onSelect = vi.fn<(rank: number | null) => void>();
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
});

function montar(props: Partial<CardFilterProps> = {}): void {
  act(() => {
    raiz?.render(
      <CardFilter
        options={[POR_VALIDAR, EN_CURSO, EN_REVISION]}
        counts={new Map([[1, 1], [2, 2]])}
        total={3}
        selectedRank={null}
        onSelect={onSelect}
        {...props}
      />,
    );
  });
}

function boton(): HTMLButtonElement {
  const encontrado = host?.querySelector<HTMLButtonElement>('.polo-card-filter-button') ?? null;
  expect(encontrado).not.toBeNull();
  return encontrado as HTMLButtonElement;
}

function opciones(): HTMLElement[] {
  return Array.from(host?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? []);
}

function teclearEnFoco(tecla: string): void {
  const destino = document.activeElement ?? boton();
  act(() => {
    destino.dispatchEvent(new KeyboardEvent('keydown', { key: tecla, bubbles: true, cancelable: true }));
  });
}

function teclearEnBoton(tecla: string): void {
  act(() => {
    boton().dispatchEvent(new KeyboardEvent('keydown', { key: tecla, bubbles: true, cancelable: true }));
  });
}

function nombreEnFoco(): string | undefined {
  return document.activeElement?.textContent?.trim();
}

function estaAbierto(): string | null {
  return boton().getAttribute('aria-expanded');
}

describe('CardFilter keyboard navigation', () => {
  it('opens with ArrowDown on the button', () => {
    montar();
    expect(estaAbierto()).toBe('false');
    teclearEnBoton('ArrowDown');
    expect(estaAbierto()).toBe('true');
    expect(host?.querySelector('.polo-card-menu')).not.toBeNull();
  });

  it('moves the focus to the active option when it opens', () => {
    montar({ selectedRank: 2 });
    teclearEnBoton('ArrowDown');
    expect(nombreEnFoco()).toContain('En progreso');
  });

  it('moves the focus in a circle and skips the options with zero items', () => {
    montar();
    teclearEnBoton('ArrowDown');
    expect(nombreEnFoco()).toContain('Todas');
    teclearEnFoco('ArrowDown');
    expect(nombreEnFoco()).toContain('Por validar');
    teclearEnFoco('ArrowDown');
    expect(nombreEnFoco()).toContain('En progreso');
    teclearEnFoco('ArrowDown');
    expect(nombreEnFoco()).toContain('Todas');
    teclearEnFoco('ArrowUp');
    expect(nombreEnFoco()).toContain('En progreso');
    expect(opciones()).toHaveLength(4);
  });

});

describe('CardFilter keyboard choice and close', () => {
  it('chooses the focused option with Enter', () => {
    montar();
    teclearEnBoton('ArrowDown');
    teclearEnFoco('ArrowDown');
    teclearEnFoco('Enter');
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(1);
  });

  it('chooses the focused option with Space', () => {
    montar();
    teclearEnBoton('ArrowDown');
    teclearEnFoco('ArrowDown');
    teclearEnFoco('ArrowDown');
    teclearEnFoco(' ');
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(2);
  });

  it('closes with Escape and returns the focus to the button', () => {
    montar();
    teclearEnBoton('ArrowDown');
    teclearEnFoco('Escape');
    expect(estaAbierto()).toBe('false');
    expect(document.activeElement).toBe(boton());
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('closes with Tab', () => {
    montar();
    teclearEnBoton('ArrowDown');
    teclearEnFoco('Tab');
    expect(estaAbierto()).toBe('false');
  });
});

describe('CardFilter pointer', () => {
  it('closes when the user clicks outside the filter', () => {
    montar();
    act(() => {
      boton().click();
    });
    expect(estaAbierto()).toBe('true');
    act(() => {
      document.body.click();
    });
    expect(estaAbierto()).toBe('false');
  });

  it('shows the active option label on the button', () => {
    montar({ selectedRank: 2 });
    expect(boton().textContent).toContain('En progreso');
  });
});
