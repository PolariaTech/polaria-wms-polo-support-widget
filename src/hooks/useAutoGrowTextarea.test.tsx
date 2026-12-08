import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAutoGrowTextarea } from './useAutoGrowTextarea';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let ancho = 300;
let alturaContenido = 40;

let observadores: FakeResizeObserver[] = [];

class FakeResizeObserver {
  readonly disconnect = vi.fn();
  readonly observe = vi.fn();
  readonly callback: () => void;

  constructor(callback: () => void) {
    this.callback = callback;
    observadores.push(this);
  }
}

function Sonda({ value }: { value: string }) {
  const ref = useAutoGrowTextarea(value);
  return <textarea ref={ref} value={value} onChange={() => undefined} />;
}

function montar(value: string): void {
  act(() => {
    raiz?.render(<Sonda value={value} />);
  });
}

function textarea(): HTMLTextAreaElement {
  const elemento = host?.querySelector('textarea');
  if (!elemento) throw new Error('sin textarea montado');
  return elemento;
}

function avisarRedimension(): void {
  act(() => {
    observadores.forEach((observador) => observador.callback());
  });
}

beforeEach(() => {
  ancho = 300;
  alturaContenido = 40;
  observadores = [];
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(() => ancho);
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(() => alturaContenido);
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
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('useAutoGrowTextarea', () => {
  it('[W-RED-34] al cambiar el ancho del textarea recalcula la altura al contenido', () => {
    montar('');
    expect(textarea().style.height).toBe('40px');
    ancho = 600;
    alturaContenido = 20;
    avisarRedimension();
    expect(textarea().style.height).toBe('20px');
  });

  it('[W-RED-35] un aviso con el mismo ancho no recalcula; al desmontar llama disconnect', () => {
    montar('');
    expect(textarea().style.height).toBe('40px');
    alturaContenido = 99;
    avisarRedimension();
    expect(textarea().style.height).toBe('40px');
    act(() => {
      raiz?.unmount();
    });
    raiz = null;
    expect(observadores).toHaveLength(1);
    expect(observadores[0]?.disconnect).toHaveBeenCalledTimes(1);
  });

  it('sin ResizeObserver sigue ajustando la altura al cambiar value', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    montar('a');
    expect(textarea().style.height).toBe('40px');
    alturaContenido = 60;
    montar('ab');
    expect(textarea().style.height).toBe('60px');
  });
});
