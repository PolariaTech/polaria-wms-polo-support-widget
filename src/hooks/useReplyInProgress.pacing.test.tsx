import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useReplyInProgress, type ReplyHandlers } from './useReplyInProgress';

type Hook = ReturnType<typeof useReplyInProgress>;

const TEXTO_LARGO = 'palabra '.repeat(150);
const TEXTO_CORTO = 'Hola';
const MAXIMO_FOTOGRAMAS = 120;

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let hook: Hook | null = null;
let pendientes: Map<number, FrameRequestCallback> = new Map();
let siguienteId = 1;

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
  const solicitudDeFotograma = vi.fn((callback: FrameRequestCallback) => {
    const frameId = siguienteId;
    siguienteId += 1;
    pendientes.set(frameId, callback);
    return frameId;
  });
  const cancelacionDeFotograma = vi.fn((frameId: number) => {
    pendientes.delete(frameId);
  });
  vi.stubGlobal('requestAnimationFrame', solicitudDeFotograma);
  vi.stubGlobal('cancelAnimationFrame', cancelacionDeFotograma);
}

/** Ejecuta el fotograma pendiente más antiguo, si lo hay. */
function avanzarFotograma(): void {
  const primero = pendientes.entries().next().value;
  if (!primero) return;
  const [frameId, callback] = primero;
  pendientes.delete(frameId);
  act(() => {
    callback(0);
  });
}

/** Deja pasar un turno de microtareas para que las promesas resueltas ejecuten sus `then`. */
async function darTurno(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

function handlersDe(convId: string): ReplyHandlers {
  return hook!.handlers(convId);
}

function textoMostrado(): string | null {
  return hook!.replyInProgress?.text ?? null;
}

beforeEach(() => {
  instalarFotogramas();
  montar();
});

afterEach(() => {
  if (raiz) desmontar();
  vi.unstubAllGlobals();
});

describe('useReplyInProgress: revelación gradual del texto', () => {
  it('un delta largo no se muestra completo en el primer fotograma', () => {
    act(() => {
      handlersDe('c1').onDelta(TEXTO_LARGO);
    });
    avanzarFotograma();
    const mostrado = textoMostrado();
    expect(mostrado).not.toBeNull();
    expect(mostrado!.length).toBeGreaterThan(0);
    expect(mostrado!.length).toBeLessThan(TEXTO_LARGO.length);
    expect(TEXTO_LARGO.startsWith(mostrado!)).toBe(true);
  });

  it('el texto largo se completa en como máximo 120 fotogramas y no quedan fotogramas pendientes', () => {
    act(() => {
      handlersDe('c1').onDelta(TEXTO_LARGO);
    });
    let fotogramas = 0;
    while (pendientes.size > 0 && fotogramas < MAXIMO_FOTOGRAMAS) {
      avanzarFotograma();
      fotogramas += 1;
    }
    expect(textoMostrado()).toBe(TEXTO_LARGO);
    expect(pendientes.size).toBe(0);
  });

  it('en cada fotograma el texto crece sin retroceder y los textos intermedios terminan en espacio', () => {
    act(() => {
      handlersDe('c1').onDelta(TEXTO_LARGO);
    });
    const textosPorFotograma: string[] = [];
    while (pendientes.size > 0 && textosPorFotograma.length < MAXIMO_FOTOGRAMAS) {
      avanzarFotograma();
      textosPorFotograma.push(textoMostrado() ?? '');
    }
    expect(textosPorFotograma.length).toBeGreaterThan(1);
    for (let indice = 1; indice < textosPorFotograma.length; indice += 1) {
      expect(textosPorFotograma[indice].startsWith(textosPorFotograma[indice - 1])).toBe(true);
    }
    const intermedios = textosPorFotograma.filter((texto) => texto !== TEXTO_LARGO);
    expect(intermedios.length).toBeGreaterThan(0);
    for (const intermedio of intermedios) {
      expect(/\s$/.test(intermedio)).toBe(true);
    }
  });

  it('un texto corto menor que el paso mínimo se muestra completo en el primer fotograma', () => {
    act(() => {
      handlersDe('c1').onDelta(TEXTO_CORTO);
    });
    avanzarFotograma();
    expect(textoMostrado()).toBe(TEXTO_CORTO);
  });

  it('un segundo delta durante la revelación sigue desde donde iba y termina en el texto completo', () => {
    act(() => {
      handlersDe('c1').onDelta(TEXTO_LARGO.slice(0, 400));
    });
    avanzarFotograma();
    const antesDelSegundoDelta = textoMostrado() ?? '';
    act(() => {
      handlersDe('c1').onDelta(TEXTO_LARGO);
    });
    avanzarFotograma();
    const despuesDelSegundoDelta = textoMostrado() ?? '';
    expect(despuesDelSegundoDelta.startsWith(antesDelSegundoDelta)).toBe(true);
    expect(despuesDelSegundoDelta.length).toBeGreaterThan(antesDelSegundoDelta.length);
    avanzarHastaTerminar();
    expect(textoMostrado()).toBe(TEXTO_LARGO);
  });
});

describe('useReplyInProgress: drain', () => {
  it('drain no se resuelve mientras queda texto por revelar y sí cuando se completa', async () => {
    act(() => {
      handlersDe('c1').onDelta(TEXTO_LARGO);
    });
    let resuelta = false;
    hook!.drain().then(() => {
      resuelta = true;
    });
    await darTurno();
    expect(resuelta).toBe(false);
    avanzarHastaTerminar();
    await darTurno();
    expect(resuelta).toBe(true);
  });

  it('CONTROL drain sin ningún delta se resuelve de inmediato', async () => {
    let resuelta = false;
    hook!.drain().then(() => {
      resuelta = true;
    });
    await darTurno();
    expect(resuelta).toBe(true);
  });

  it('clear en medio de la revelación resuelve el drain, deja el estado vacío y sin fotograma programado', async () => {
    act(() => {
      handlersDe('c1').onDelta(TEXTO_LARGO);
    });
    avanzarFotograma();
    let resuelta = false;
    hook!.drain().then(() => {
      resuelta = true;
    });
    act(() => {
      hook!.clear();
    });
    await darTurno();
    expect(resuelta).toBe(true);
    expect(hook!.replyInProgress).toBeNull();
    expect(pendientes.size).toBe(0);
  });
});

/** Ejecuta fotogramas hasta que no quede ninguno pendiente, con tope de seguridad. */
function avanzarHastaTerminar(): void {
  let fotogramas = 0;
  while (pendientes.size > 0 && fotogramas < MAXIMO_FOTOGRAMAS) {
    avanzarFotograma();
    fotogramas += 1;
  }
}
