import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import App from '../App';
import { CONVERSATIONS_STORAGE_KEY } from '../lib/storage';
import { __resetTokenManagerForTests, configureTokenFetcher, getValidToken, TokenAuthError } from '../lib/authToken';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale } from '../i18n';

const TITULO_SESION = 'No pude verificar tu sesión';
const TEXTO_SESION = 'Intenta de nuevo en unos segundos.';
const CONVERSACION = 'Consulta de prueba';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  setLocale('es');
  setBackendConfig(resolveBackendConfig({ backend: 'polo' }, undefined));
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
  localStorage.clear();
  __resetTokenManagerForTests();
  resetBackendConfig();
});

/** Monta la app; va después de sembrar localStorage, porque el historial se lee al montar. */
function montarApp(): void {
  act(() => {
    raiz?.render(<App />);
  });
}

function botonChat(): HTMLButtonElement {
  return document.querySelector<HTMLButtonElement>('#chat-button') as HTMLButtonElement;
}

function abrirChat(): void {
  act(() => botonChat().click());
}

function ventana(): HTMLElement | null {
  return document.querySelector<HTMLElement>('#modal-container');
}

function botonPorEtiqueta(etiqueta: string): HTMLButtonElement | undefined {
  return Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find((boton) => boton.getAttribute('aria-label') === etiqueta);
}

/** Provoca un fallo de sesión real: el token manager avisa a los oyentes de onAuthError. */
async function provocarErrorDeSesion(): Promise<void> {
  configureTokenFetcher(() => Promise.reject(new TokenAuthError('sesión inválida de prueba')));
  await act(async () => {
    await getValidToken().catch(() => undefined);
  });
}

describe('alertas de sesión dentro de Polo', () => {
  it('[W-ALE-08] en polo con el chat abierto, un error de sesión muestra la tarjeta y el chat sigue abierto', async () => {
    montarApp();
    abrirChat();
    await provocarErrorDeSesion();
    expect(ventana()).not.toBeNull();
    const tarjeta = document.querySelector('[role="alertdialog"]');
    expect(tarjeta?.textContent).toContain(TITULO_SESION);
    expect(tarjeta?.textContent).toContain(TEXTO_SESION);
  });

  it('[W-ALE-09] en polo con el chat cerrado, un error de sesión muestra el globo y su botón lo quita', async () => {
    montarApp();
    expect(ventana()).toBeNull();
    await provocarErrorDeSesion();
    const globo = document.querySelector('[role="alert"]');
    expect(globo?.textContent).toContain(TITULO_SESION);
    expect(globo?.textContent).toContain(TEXTO_SESION);
    act(() => botonPorEtiqueta('Cerrar aviso')?.click());
    expect(document.querySelector('[role="alert"]')).toBeNull();
  });

  it('[W-ALE-10] cerrar el chat con la confirmación de borrar pendiente no borra la conversación', async () => {
    localStorage.setItem(
      CONVERSATIONS_STORAGE_KEY,
      JSON.stringify([{ id: 'conv-1', title: CONVERSACION, createdAt: 1, updatedAt: 1, messages: [] }]),
    );
    montarApp();
    abrirChat();
    act(() => botonPorEtiqueta('Historial de conversaciones')?.click());
    act(() => botonPorEtiqueta(`Eliminar conversación "${CONVERSACION}"`)?.click());
    expect(document.querySelector('[role="alertdialog"]')?.textContent).toContain('Eliminar');
    act(() => botonPorEtiqueta('Cerrar chat')?.click());
    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    await act(async () => {
      await new Promise((resolver) => setTimeout(resolver, 400));
    });
    expect(localStorage.getItem(CONVERSATIONS_STORAGE_KEY)).toContain(CONVERSACION);
  });
});
