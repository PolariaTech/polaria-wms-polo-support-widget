import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CardRegistered } from './CardRegistered';
import { setLocale } from '../../i18n';
import type { CardRegistered as CardRegisteredData } from '../../types';

const TITULO_LARGO = 'Reporte de inventario sin recorte: '.padEnd(150, 'con todas sus palabras ');
const TARJETA: CardRegisteredData = { type: 'registered', key: 'POL-520', title: TITULO_LARGO };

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

function montar(): void {
  act(() => {
    raiz?.render(<CardRegistered card={TARJETA} />);
  });
}

describe('CardRegistered', () => {
  it('shows the confirmation text, the key and the full title', () => {
    montar();
    expect(host?.textContent).toContain('Listo, quedó registrada');
    expect(host?.querySelector('.polo-card-key')?.textContent).toBe('POL-520');
    expect(host?.textContent).toContain(TITULO_LARGO);
  });

  it('is a labeled group with a decorative check icon', () => {
    montar();
    expect(host?.querySelector('[role="group"]')).not.toBeNull();
    expect(host?.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  });

  it('has no buttons', () => {
    montar();
    expect(host?.querySelectorAll('button')).toHaveLength(0);
  });

  it('shows the reporting question outside the registered box, with the key on its own line', () => {
    montar();
    const caja = host?.querySelector('.polo-card-registered');
    expect(caja).not.toBeNull();
    expect(host?.textContent).toContain('¿Quieres reportar algo más?');
    expect(caja?.textContent).not.toContain('¿Quieres reportar algo más?');
    expect(host?.querySelector('.polo-card-key')?.parentElement?.textContent?.trim()).toBe('POL-520');
  });
});
