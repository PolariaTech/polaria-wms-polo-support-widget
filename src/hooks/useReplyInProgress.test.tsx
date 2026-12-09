import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useReplyInProgress, type ReplyHandlers } from './useReplyInProgress';

type Hook = ReturnType<typeof useReplyInProgress>;

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let hook: Hook | null = null;
let pendientes: Map<number, FrameRequestCallback> = new Map();
let siguienteId = 1;
let solicitudesDeFotograma = vi.fn<(callback: FrameRequestCallback) => number>();
let cancelaciones = vi.fn<(frameId: number) => void>();

function Harness() {
  hook = useReplyInProgress();
  return null;
}

function montar(): void {
  host = document.createElement('div');
  document.body.appendChild(host);
  raiz = createRoot(host);
  act(() => {
    raiz?.render(<Harness />);
  });
}

function desmontar(): void {
  act(() => {
    raiz?.unmount();
  });
  raiz = null;
  host?.remove();
  host = null;
}

function instalarFotogramas(): void {
  pendientes = new Map();
  siguienteId = 1;
  solicitudesDeFotograma = vi.fn((callback: FrameRequestCallback) => {
    const frameId = siguienteId;
    siguienteId += 1;
    pendientes.set(frameId, callback);
    return frameId;
  });
  cancelaciones = vi.fn((frameId: number) => {
    pendientes.delete(frameId);
  });
  vi.stubGlobal('requestAnimationFrame', solicitudesDeFotograma);
  vi.stubGlobal('cancelAnimationFrame', cancelaciones);
}

function flushFrame(): void {
  const primero = pendientes.entries().next().value;
  if (!primero) return;
  const [frameId, callback] = primero;
  pendientes.delete(frameId);
  act(() => {
    callback(0);
  });
}

function handlersDe(convId: string): ReplyHandlers {
  return hook!.handlers(convId);
}

beforeEach(() => {
  instalarFotogramas();
  montar();
});

afterEach(() => {
  if (raiz) desmontar();
  vi.unstubAllGlobals();
});

describe('useReplyInProgress: estado inicial y actualización por fotograma', () => {
  it('empieza sin respuesta en curso y sin trabajo', () => {
    expect(hook!.replyInProgress).toBeNull();
    expect(hook!.isWorking).toBe(false);
  });

  it('onDelta se pinta en el siguiente fotograma con el texto acumulado', () => {
    act(() => {
      handlersDe('c1').onDelta('Ho');
    });
    flushFrame();
    expect(hook!.replyInProgress).toEqual({ convId: 'c1', text: 'Ho' });
    act(() => {
      handlersDe('c1').onDelta('Hola');
    });
    flushFrame();
    expect(hook!.replyInProgress).toEqual({ convId: 'c1', text: 'Hola' });
  });

  it('50 onDelta en el mismo fotograma piden un solo fotograma y pintan el último', () => {
    const handlers = handlersDe('c1');
    for (let indice = 1; indice <= 50; indice += 1) {
      act(() => {
        handlers.onDelta('x'.repeat(indice));
      });
    }
    expect(solicitudesDeFotograma).toHaveBeenCalledTimes(1);
    flushFrame();
    expect(hook!.replyInProgress).toEqual({ convId: 'c1', text: 'x'.repeat(50) });
  });
});

describe('useReplyInProgress: indicador de trabajo', () => {
  it('onWorking enciende isWorking y el siguiente onDelta lo apaga de inmediato', () => {
    act(() => {
      handlersDe('c1').onWorking();
    });
    expect(hook!.isWorking).toBe(true);
    act(() => {
      handlersDe('c1').onDelta('Ho');
    });
    expect(hook!.isWorking).toBe(false);
  });
});

describe('useReplyInProgress: limpieza y generaciones', () => {
  it('clear cancela el fotograma pendiente y deja el estado vacío', () => {
    act(() => {
      handlersDe('c1').onWorking();
      handlersDe('c1').onDelta('Ho');
    });
    act(() => {
      hook!.clear();
    });
    expect(cancelaciones).toHaveBeenCalledWith(1);
    flushFrame();
    expect(hook!.replyInProgress).toBeNull();
    expect(hook!.isWorking).toBe(false);
  });

  it('un onDelta de un handler capturado antes de clear se ignora; uno nuevo sí funciona', () => {
    const handlersViejos = handlersDe('c1');
    act(() => {
      hook!.clear();
    });
    act(() => {
      handlersViejos.onDelta('Viejo');
    });
    flushFrame();
    expect(hook!.replyInProgress).toBeNull();
    const handlersNuevos = handlersDe('c1');
    act(() => {
      handlersNuevos.onDelta('Nuevo');
    });
    flushFrame();
    expect(hook!.replyInProgress).toEqual({ convId: 'c1', text: 'Nuevo' });
  });

  it('al desmontar con un fotograma pendiente se cancela', () => {
    act(() => {
      handlersDe('c1').onDelta('Ho');
    });
    desmontar();
    expect(cancelaciones).toHaveBeenCalledWith(1);
  });
});
