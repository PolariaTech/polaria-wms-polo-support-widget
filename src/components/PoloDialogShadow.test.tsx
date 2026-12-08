import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PoloDialog } from './PoloDialog';
import { confirmDestructiveAction } from '../lib/alerts';
import { mostrarDialogoInfo, responderDialogo } from '../lib/poloAlerts';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale } from '../i18n';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let sombra: ShadowRoot | null = null;

beforeEach(() => {
  setLocale('es');
  setBackendConfig(resolveBackendConfig({ backend: 'polo' }, undefined));
  host = document.createElement('div');
  document.body.appendChild(host);
  sombra = host.attachShadow({ mode: 'open' });
  const contenedor = document.createElement('div');
  sombra.appendChild(contenedor);
  raiz = createRoot(contenedor);
  act(() => {
    raiz?.render(<PoloDialog />);
  });
});

afterEach(() => {
  act(() => {
    responderDialogo(false);
    raiz?.unmount();
  });
  raiz = null;
  host?.remove();
  host = null;
  sombra = null;
  resetBackendConfig();
});

function dialogo(): HTMLElement | null {
  return sombra?.querySelector<HTMLElement>('[role="alertdialog"]') ?? null;
}

function botones(): HTMLButtonElement[] {
  return Array.from(dialogo()?.querySelectorAll('button') ?? []);
}

function elementoConFoco(): Element | null {
  return sombra?.activeElement ?? null;
}

function abrirConfirmacion(titulo: string, texto: string, accion: string): Promise<boolean> {
  let respuesta: Promise<boolean> = Promise.resolve(false);
  act(() => {
    respuesta = confirmDestructiveAction(titulo, texto, accion);
  });
  return respuesta;
}

/** Dispara la tecla sobre el elemento con foco. `composed` hace que llegue al listener del documento, como un teclado real. */
function pulsarTecla(tecla: string, shiftKey = false): void {
  const destino = elementoConFoco() ?? document.body;
  act(() => {
    destino.dispatchEvent(new KeyboardEvent('keydown', { key: tecla, shiftKey, bubbles: true, composed: true }));
  });
}

describe('PoloDialog dentro de un shadow root: confirmar', () => {
  it('[W-ALE-13] con foco en Cancelar, Tab pasa a la acción, otro Tab vuelve a Cancelar y Shift+Tab va a la acción', async () => {
    const respuesta = abrirConfirmacion('¿Borrar?', 'Se borra.', 'Borrar');
    expect(botones()).toHaveLength(2);
    const [cancelar, accion] = botones() as [HTMLButtonElement, HTMLButtonElement];
    expect(elementoConFoco()).toBe(cancelar);

    pulsarTecla('Tab');
    expect(elementoConFoco()).toBe(accion);

    pulsarTecla('Tab');
    expect(elementoConFoco()).toBe(cancelar);

    pulsarTecla('Tab', true);
    expect(elementoConFoco()).toBe(accion);

    responderDialogo(false);
    expect(await respuesta).toBe(false);
  });
});

describe('PoloDialog dentro de un shadow root: foco de retorno', () => {
  it('[W-ALE-14] al cerrar, el foco vuelve al botón del mismo shadow root que lo tenía al abrirse', () => {
    const origen = document.createElement('button');
    sombra?.appendChild(origen);
    act(() => {
      origen.focus();
    });
    expect(elementoConFoco()).toBe(origen);

    act(() => {
      mostrarDialogoInfo('Aviso', 'Texto del aviso');
    });
    expect(botones()).toHaveLength(1);
    expect(elementoConFoco()).toBe(botones()[0]);

    act(() => {
      botones()[0]?.click();
    });
    expect(dialogo()).toBeNull();
    expect(elementoConFoco()).toBe(origen);
  });
});
