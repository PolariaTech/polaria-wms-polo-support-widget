import { act, useEffect, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useFocusRestore } from './useFocusRestore';
import { useFocusTrap } from './useFocusTrap';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let sombra: ShadowRoot | null = null;

beforeEach(() => {
  host = document.createElement('div');
  document.body.appendChild(host);
  sombra = host.attachShadow({ mode: 'open' });
  const contenedor = document.createElement('div');
  sombra.appendChild(contenedor);
  raiz = createRoot(contenedor);
});

afterEach(() => {
  act(() => {
    raiz?.unmount();
  });
  raiz = null;
  host?.remove();
  host = null;
  sombra = null;
});

/** Contenedor con dos botones, atrapado por useFocusTrap mientras `activa`. */
function Trampa({ activa }: { activa: boolean }) {
  const contenedor = useFocusTrap<HTMLDivElement>(activa);
  return (
    <div ref={contenedor}>
      <button type="button">primero</button>
      <button type="button">ultimo</button>
    </div>
  );
}

/** Mueve el foco a su botón al montarse. useFocusRestore va antes, así que captura el foco previo. */
function Panel() {
  useFocusRestore();
  const dentro = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    dentro.current?.focus();
  }, []);
  return (
    <button ref={dentro} type="button">
      dentro
    </button>
  );
}

function montar(elemento: React.ReactElement): void {
  act(() => {
    raiz?.render(elemento);
  });
}

function enfocado(): Element | null {
  return sombra?.activeElement ?? null;
}

function botonPorTexto(texto: string): HTMLButtonElement | undefined {
  return Array.from(sombra?.querySelectorAll('button') ?? []).find((boton) => boton.textContent === texto);
}

function crearBotonFuera(texto: string): HTMLButtonElement {
  const boton = document.createElement('button');
  boton.textContent = texto;
  sombra?.appendChild(boton);
  return boton;
}

/** Dispara Tab sobre el elemento con foco. `composed` hace que llegue al listener del documento, como un teclado real. */
function pulsarTab(shiftKey = false): void {
  const destino = enfocado() ?? document.body;
  act(() => {
    destino.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, composed: true }));
  });
}

describe('useFocusTrap dentro de un shadow root', () => {
  it('[W-FOC-01] con el foco en el último, Tab lo lleva al primero; con el foco en el primero, Shift+Tab lo lleva al último', () => {
    montar(<Trampa activa />);
    const primero = botonPorTexto('primero');
    const ultimo = botonPorTexto('ultimo');
    expect(primero).toBeDefined();
    expect(ultimo).toBeDefined();

    act(() => {
      ultimo?.focus();
    });
    pulsarTab();
    expect(enfocado()).toBe(primero);

    pulsarTab(true);
    expect(enfocado()).toBe(ultimo);
  });

  it('[W-FOC-02] al desactivarse, el foco vuelve al elemento que lo tenía antes, dentro del mismo shadow root', () => {
    const origen = crearBotonFuera('origen');
    act(() => {
      origen.focus();
    });
    montar(<Trampa activa />);
    expect(enfocado()).toBe(botonPorTexto('primero'));

    montar(<Trampa activa={false} />);
    expect(enfocado()).toBe(origen);
  });
});

describe('useFocusRestore dentro de un shadow root', () => {
  it('[W-FOC-03] al desmontarse, el foco vuelve al elemento que lo tenía antes, dentro del shadow root', () => {
    const origen = crearBotonFuera('origen');
    act(() => {
      origen.focus();
    });
    montar(<Panel />);
    expect(enfocado()).toBe(botonPorTexto('dentro'));

    montar(<p>sin panel</p>);
    expect(enfocado()).toBe(origen);
  });
});
