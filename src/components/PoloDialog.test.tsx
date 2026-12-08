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

beforeEach(() => {
  setLocale('es');
  setBackendConfig(resolveBackendConfig({ backend: 'polo' }, undefined));
  host = document.createElement('div');
  document.body.appendChild(host);
  raiz = createRoot(host);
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
  resetBackendConfig();
});

function dialogo(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[role="alertdialog"]');
}

function botones(): HTMLButtonElement[] {
  return Array.from(dialogo()?.querySelectorAll('button') ?? []);
}

function abrirConfirmacion(titulo: string, texto: string, accion: string): Promise<boolean> {
  let respuesta: Promise<boolean> = Promise.resolve(false);
  act(() => {
    respuesta = confirmDestructiveAction(titulo, texto, accion);
  });
  return respuesta;
}

function pulsarEnFoco(tecla: string, shiftKey = false): void {
  const destino = document.activeElement ?? document.body;
  act(() => {
    destino.dispatchEvent(new KeyboardEvent('keydown', { key: tecla, shiftKey, bubbles: true }));
  });
}

describe('PoloDialog de confirmación', () => {
  it('[W-ALE-05] es un alertdialog con nombre igual al título, foco en Cancelar y Escape resuelve false', async () => {
    const respuesta = abrirConfirmacion('¿Borrar conversación?', 'Se borra para siempre.', 'Borrar');
    expect(dialogo()).not.toBeNull();
    expect(dialogo()?.getAttribute('aria-modal')).toBe('true');
    const nombre = document.getElementById(dialogo()?.getAttribute('aria-labelledby') ?? '');
    expect(nombre?.textContent).toBe('¿Borrar conversación?');
    const descripcion = document.getElementById(dialogo()?.getAttribute('aria-describedby') ?? '');
    expect(descripcion?.textContent).toBe('Se borra para siempre.');
    expect(document.activeElement?.textContent).toBe('Cancelar');
    pulsarEnFoco('Escape');
    expect(await respuesta).toBe(false);
    expect(dialogo()).toBeNull();
  });

  it('[W-ALE-06] Tab y Shift+Tab no sacan el foco del diálogo', () => {
    abrirConfirmacion('¿Borrar?', 'Se borra.', 'Borrar');
    const lista = botones();
    expect(lista.length).toBe(2);
    const primero = lista[0] as HTMLButtonElement;
    const ultimo = lista[lista.length - 1] as HTMLButtonElement;

    act(() => ultimo.focus());
    pulsarEnFoco('Tab');
    expect(document.activeElement).toBe(primero);

    pulsarEnFoco('Tab', true);
    expect(document.activeElement).toBe(ultimo);
    expect(dialogo()?.contains(document.activeElement)).toBe(true);
    responderDialogo(false);
  });

  it('[W-ALE-07] en información, «Entendido» cierra el diálogo, es el único botón y devuelve el foco', () => {
    const origen = document.createElement('button');
    document.body.appendChild(origen);
    origen.focus();
    act(() => {
      mostrarDialogoInfo('Aviso', 'Texto del aviso');
    });
    expect(botones().map((boton) => boton.textContent)).toEqual(['Entendido']);
    expect(document.activeElement).toBe(botones()[0]);
    const imagen = dialogo()?.querySelector('img');
    expect(imagen?.getAttribute('alt')).toBe('');
    expect(imagen?.getAttribute('aria-hidden')).toBe('true');
    act(() => {
      botones()[0]?.click();
    });
    expect(dialogo()).toBeNull();
    expect(document.activeElement).toBe(origen);
    origen.remove();
  });
});
