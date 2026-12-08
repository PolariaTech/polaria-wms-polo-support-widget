import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePresencia } from './usePresencia';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

function Sonda({ visible, ms }: { visible: boolean; ms: number }) {
  const { montado, saliendo } = usePresencia(visible, ms);
  return <span>{`${montado ? 'montado' : 'fuera'}-${saliendo ? 'saliendo' : 'quieto'}`}</span>;
}

function montar(visible: boolean, ms: number): void {
  act(() => {
    raiz?.render(<Sonda visible={visible} ms={ms} />);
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

describe('usePresencia', () => {
  it('[W-RED-45] visible pasa a oculto: sigue montado y saliendo durante 450 ms y luego desmonta', () => {
    montar(true, 450);
    expect(estado()).toBe('montado-quieto');

    montar(false, 450);
    expect(estado()).toBe('montado-saliendo');
    avanzar(449);
    expect(estado()).toBe('montado-saliendo');
    avanzar(1);
    expect(estado()).toBe('fuera-quieto');
  });

  it('[W-RED-45] reaparecer durante la salida cancela el temporizador y queda montado sin salir', () => {
    montar(true, 450);
    montar(false, 450);
    avanzar(200);
    montar(true, 450);
    expect(estado()).toBe('montado-quieto');
    avanzar(1000);
    expect(estado()).toBe('montado-quieto');
  });

  it('[W-RED-45] con ms 0 desmonta de inmediato al pasar a oculto', () => {
    montar(true, 0);
    montar(false, 0);
    expect(estado()).toBe('fuera-quieto');
  });

  it('con visible false al inicio no monta nada', () => {
    montar(false, 450);
    expect(estado()).toBe('fuera-quieto');
  });
});
