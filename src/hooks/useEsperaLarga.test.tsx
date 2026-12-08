import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useEsperaLarga } from './useEsperaLarga';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

function Sonda({ esperando }: { esperando: boolean }) {
  const larga = useEsperaLarga(esperando);
  return <span>{larga ? 'larga' : 'corta'}</span>;
}

function montar(esperando: boolean): void {
  act(() => {
    raiz?.render(<Sonda esperando={esperando} />);
  });
}

function avanzar(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function estado(): string | null | undefined {
  return host?.textContent;
}

beforeEach(() => {
  vi.useFakeTimers();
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
  vi.useRealTimers();
});

describe('useEsperaLarga', () => {
  it('pasa a larga tras 3000 ms seguidos; al volver a false regresa de inmediato y una espera nueva cuenta desde cero', () => {
    montar(true);
    avanzar(2999);
    expect(estado()).toBe('corta');
    avanzar(1);
    expect(estado()).toBe('larga');
    montar(false);
    expect(estado()).toBe('corta');
    montar(true);
    avanzar(2999);
    expect(estado()).toBe('corta');
    avanzar(1);
    expect(estado()).toBe('larga');
  });
});
