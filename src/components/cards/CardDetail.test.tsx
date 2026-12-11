import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CardDetail } from './CardDetail';
import { setLocale } from '../../i18n';
import type { CardDetail as CardDetailData, CardStep } from '../../types';

const TITULO_140 = 'Reporte de inventario sin recorte: '.padEnd(140, 'con todas sus palabras ');

const SEIS_PASOS: CardStep[] = [
  { label: 'Registrada', status: 'done' },
  { label: 'En revisión', status: 'done' },
  { label: 'Backlog', status: 'done' },
  { label: 'En progreso', status: 'current' },
  { label: 'En paso a producción', status: 'pending' },
  { label: 'Completado', status: 'pending' },
];

const EN_PROGRESO: CardDetailData = {
  type: 'detail',
  key: 'POL-412',
  title: TITULO_140,
  createdLabel: '8 de diciembre de 2026',
  state: { label: 'En progreso', rank: 2 },
  steps: SEIS_PASOS,
  assignment: 'Ana Martínez',
  estimate: '2 días estimados',
};

const BLOQUEADA: CardDetailData = {
  type: 'detail',
  key: 'POL-398',
  title: 'El reporte de inventario no exporta a Excel cuando hay más de mil filas',
  createdLabel: null,
  state: { label: 'Bloqueado', rank: 7 },
  steps: [
    { label: 'Registrada', status: 'done' },
    { label: 'Bloqueado', status: 'blocked' },
    { label: 'En progreso', status: 'pending' },
    { label: 'En paso a producción', status: 'pending' },
    { label: 'Completado', status: 'pending' },
  ],
  assignment: 'sin asignar',
  estimate: 'aún sin estimar',
};

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  setLocale('es');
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

function montar(card: CardDetailData): void {
  act(() => {
    raiz?.render(<CardDetail card={card} />);
  });
}

function pasos(): HTMLLIElement[] {
  return Array.from(host?.querySelectorAll<HTMLLIElement>('li') ?? []);
}

describe('CardDetail header and title', () => {
  it('shows the key, the created label and the full 140-character title', () => {
    montar(EN_PROGRESO);
    expect(host?.querySelector('.polo-card-key')?.textContent).toBe('POL-412');
    expect(host?.textContent).toContain('Creada el 8 de diciembre de 2026');
    expect(host?.querySelector('.polo-card-detail-title')?.textContent).toBe(TITULO_140);
  });

  it('names the group with the key and the full title', () => {
    montar(EN_PROGRESO);
    expect(host?.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe(`POL-412 ${TITULO_140}`);
  });

  it('omits the created label when createdLabel is null', () => {
    montar(BLOQUEADA);
    expect(host?.textContent).not.toContain('Creada');
  });
});

describe('CardDetail steps', () => {
  it('renders six list items for six steps, with the current one marked', () => {
    montar(EN_PROGRESO);
    expect(host?.querySelectorAll('ol.polo-card-steps')).toHaveLength(1);
    expect(pasos()).toHaveLength(6);
    const actual = pasos()[3];
    expect(actual.getAttribute('aria-current')).toBe('step');
    expect(actual.classList.contains('is-current')).toBe(true);
  });

  it('gives each step the class of its status', () => {
    montar(EN_PROGRESO);
    expect(pasos().map((paso) => paso.className)).toEqual([
      'is-done',
      'is-done',
      'is-done',
      'is-current',
      'is-pending',
      'is-pending',
    ]);
  });

  it('speaks the status of done and current steps and leaves pending ones without it', () => {
    montar(EN_PROGRESO);
    expect(pasos()[0].querySelector('.sr-only')?.textContent).toBe('Completado');
    expect(pasos()[3].querySelector('.sr-only')?.textContent).toBe('Paso actual');
    expect(pasos()[4].querySelector('.sr-only')).toBeNull();
  });

  it('marks the blocked step with its class, aria-current and the assignment line', () => {
    montar(BLOQUEADA);
    const bloqueado = pasos()[1];
    expect(bloqueado.classList.contains('is-blocked')).toBe(true);
    expect(bloqueado.getAttribute('aria-current')).toBe('step');
    expect(bloqueado.querySelector('small')?.textContent).toBe('sin asignar · aún sin estimar');
    expect(bloqueado.querySelector('.sr-only')?.textContent).toBe('Bloqueado');
  });

  it('shows no small line under pending steps', () => {
    montar(BLOQUEADA);
    const pendientes = pasos().filter((paso) => paso.classList.contains('is-pending'));
    expect(pendientes).toHaveLength(3);
    expect(pendientes.some((paso) => paso.querySelector('small') !== null)).toBe(false);
  });

  it('shows no small line when the current step has no assignment and no estimate', () => {
    montar({ ...EN_PROGRESO, assignment: null, estimate: null });
    expect(host?.querySelectorAll('small')).toHaveLength(0);
  });

  it('shows no list when there is no information about the state', () => {
    montar({ ...EN_PROGRESO, state: undefined, steps: [] });
    expect(host?.querySelectorAll('ol')).toHaveLength(0);
    expect(host?.querySelectorAll('li')).toHaveLength(0);
  });

  it('shows the state label alone when there are state and no steps', () => {
    montar({ ...EN_PROGRESO, steps: [] });
    expect(host?.querySelectorAll('ol')).toHaveLength(0);
    expect(host?.textContent).toContain('En progreso');
  });

  it('renders no buttons', () => {
    montar(EN_PROGRESO);
    expect(host?.querySelectorAll('button')).toHaveLength(0);
  });
});
