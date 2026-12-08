import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessagesArea } from '../components/MessagesArea';
import { setLocale } from '../i18n';
import type { Message } from '../types';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';

const ALTO_VISIBLE = 300;
const ALTO_INICIAL = 500;
const ALTO_CON_MENSAJE_NUEVO = 700;
const ALTO_CRECIDO = 885;
const POSICION_AL_FINAL = 200;

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let observadores: FakeResizeObserver[] = [];
let alturaScroll = ALTO_INICIAL;
let posicion = POSICION_AL_FINAL;

class FakeResizeObserver {
  readonly disconnect = vi.fn();
  readonly observe = vi.fn();
  readonly callback: () => void;

  constructor(callback: () => void) {
    this.callback = callback;
    observadores.push(this);
  }
}

function mensaje(marca: number): Message {
  return { role: 'ai', type: 'text', content: `mensaje ${marca}`, timestamp: marca };
}

function montarArea(messages: Message[]): void {
  act(() => {
    raiz?.render(<MessagesArea messages={messages} isSending={false} onImageClick={vi.fn()} />);
  });
}

function contenedor(): HTMLElement {
  const elemento = host?.querySelector<HTMLElement>('#messages-container');
  if (!elemento) throw new Error('sin #messages-container montado');
  return elemento;
}

function columna(): HTMLElement {
  const elemento = host?.querySelector<HTMLElement>('#messages-column');
  if (!elemento) throw new Error('sin #messages-column montado');
  return elemento;
}

/** happy-dom no calcula el layout: las medidas del scroller se fijan por propiedad y el scrollTop queda escribible. */
function fijarMedidas(): void {
  const scroller = contenedor();
  Object.defineProperty(scroller, 'clientHeight', { configurable: true, get: () => ALTO_VISIBLE });
  Object.defineProperty(scroller, 'scrollHeight', { configurable: true, get: () => alturaScroll });
  Object.defineProperty(scroller, 'scrollTop', {
    configurable: true,
    get: () => posicion,
    set: (valor: number) => {
      posicion = valor;
    },
  });
}

/** El navegador avisa a los observadores cuando el alto cambia. */
function avisarObservadores(): void {
  act(() => {
    observadores.forEach((observador) => observador.callback());
  });
}

/**
 * Monta el área, fija las medidas y dispara los observadores una vez, como hace el navegador al observar.
 * La persona queda al final (scrollTop 200).
 */
function montarConMedidas(messages: Message[]): void {
  montarArea(messages);
  fijarMedidas();
  avisarObservadores();
  posicion = POSICION_AL_FINAL;
}

/** La persona desplaza el scroller: despacha un evento scroll real a la posición indicada. */
function desplazar(valor: number): void {
  posicion = valor;
  act(() => {
    contenedor().dispatchEvent(new Event('scroll', { bubbles: true }));
  });
}

/** La lista crece sin re-render (imagen que carga) y avisa a los observadores. */
function crecer(): void {
  alturaScroll = ALTO_CRECIDO;
  avisarObservadores();
}

/** Llega un mensaje nuevo: re-render con otro arreglo de mensajes y el scroller ya más alto. */
function llegaMensajeNuevo(): void {
  alturaScroll = ALTO_CON_MENSAJE_NUEVO;
  montarArea([mensaje(1), mensaje(2)]);
}

beforeEach(() => {
  setLocale('es');
  observadores = [];
  alturaScroll = ALTO_INICIAL;
  posicion = POSICION_AL_FINAL;
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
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
  resetBackendConfig();
});

describe('seguir al final con polo: el crecimiento de la lista (imágenes y vídeos) lleva al final', () => {
  beforeEach(() => {
    setBackendConfig(resolveBackendConfig({ backend: 'polo' }, undefined));
  });

  it('[W-SCR-01] polo: con scrollTop 200, crece -> scrollTop 885', () => {
    montarConMedidas([mensaje(1)]);
    crecer();
    expect(contenedor().scrollTop).toBe(ALTO_CRECIDO);
  });

  it('[W-SCR-02] polo: la persona desplaza a 0, crece -> hay un observador creado y scrollTop sigue en 0', () => {
    montarConMedidas([mensaje(1)]);
    desplazar(0);
    crecer();
    expect(observadores.length).toBeGreaterThan(0);
    expect(contenedor().scrollTop).toBe(0);
  });

  it('[W-SCR-03] polo: la persona desplaza a 0; llega un mensaje nuevo -> 700; después crece -> 885', () => {
    montarConMedidas([mensaje(1)]);
    desplazar(0);
    llegaMensajeNuevo();
    expect(contenedor().scrollTop).toBe(ALTO_CON_MENSAJE_NUEVO);
    crecer();
    expect(contenedor().scrollTop).toBe(ALTO_CRECIDO);
  });

  it('[W-SCR-04] polo, borde: a 24 px del final sigue al final (crece -> 885); a 25 px no (sigue en 175)', () => {
    montarConMedidas([mensaje(1)]);
    desplazar(176);
    crecer();
    expect(contenedor().scrollTop).toBe(ALTO_CRECIDO);
    alturaScroll = ALTO_INICIAL;
    avisarObservadores();
    desplazar(175);
    crecer();
    expect(contenedor().scrollTop).toBe(175);
  });
});

describe('seguir al final con polo: el alto que cambia sin que la persona toque nada no la aleja', () => {
  beforeEach(() => {
    setBackendConfig(resolveBackendConfig({ backend: 'polo' }, undefined));
  });

  it('[W-SCR-09] polo: montado y al final; el alto pasa a 759 y llega un scroll sin tocar nada; después el observador lleva a 885', () => {
    montarConMedidas([mensaje(1)]);
    alturaScroll = 759;
    desplazar(278);
    alturaScroll = ALTO_CRECIDO;
    crecer();
    expect(contenedor().scrollTop).toBe(ALTO_CRECIDO);
  });

  it('[W-SCR-10] CONTROL polo: la persona desplaza a 0; el alto pasa a 759 con un scroll en 0; después crece -> scrollTop sigue en 0', () => {
    montarConMedidas([mensaje(1)]);
    desplazar(0);
    alturaScroll = 759;
    desplazar(0);
    crecer();
    expect(contenedor().scrollTop).toBe(0);
  });
});

describe('seguir al final con polo: observador, desmontaje y medidas', () => {
  beforeEach(() => {
    setBackendConfig(resolveBackendConfig({ backend: 'polo' }, undefined));
  });

  it('[W-SCR-05] polo: el observador observa #messages-column y #messages-container', () => {
    montarConMedidas([mensaje(1)]);
    expect(observadores).toHaveLength(1);
    const observador = observadores[0];
    expect(observador?.observe).toHaveBeenCalledWith(columna());
    expect(observador?.observe).toHaveBeenCalledWith(contenedor());
  });

  it('[W-SCR-06] polo: al desmontar se llama disconnect', () => {
    montarConMedidas([mensaje(1)]);
    expect(observadores).toHaveLength(1);
    act(() => {
      raiz?.unmount();
    });
    raiz = null;
    expect(observadores[0]?.disconnect).toHaveBeenCalled();
  });
});

describe('controles: sin polo o sin ResizeObserver el comportamiento de siempre no cambia', () => {
  it('[W-SCR-07] CONTROL n8n: no crea ningún ResizeObserver y un mensaje nuevo lleva el scroll a 700', () => {
    montarConMedidas([mensaje(1)]);
    expect(observadores).toHaveLength(0);
    llegaMensajeNuevo();
    expect(contenedor().scrollTop).toBe(ALTO_CON_MENSAJE_NUEVO);
  });

  it('[W-SCR-08] CONTROL polo sin ResizeObserver: monta sin error y un mensaje nuevo lleva el scroll a 700', () => {
    setBackendConfig(resolveBackendConfig({ backend: 'polo' }, undefined));
    vi.stubGlobal('ResizeObserver', undefined);
    expect(() => montarConMedidas([mensaje(1)])).not.toThrow();
    llegaMensajeNuevo();
    expect(contenedor().scrollTop).toBe(ALTO_CON_MENSAJE_NUEVO);
  });
});
