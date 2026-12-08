import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessageBubble } from './MessageBubble';
import { resolveFileUrl } from '../lib/archivosLectura';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale } from '../i18n';
import type { Message } from '../types';

vi.mock('../lib/archivosLectura', () => ({ resolveFileUrl: vi.fn() }));

const resolver = vi.mocked(resolveFileUrl);
const CLAVE = 'media/u/c/a.mp4';
const URL_FIRMADA = 'https://cdn.ejemplo.test/media/u/c/a.mp4?firma=prueba';
const TEXTO_ERROR = 'No pude consultar eso ahora.';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  setLocale('es');
  resolver.mockReset();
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
  resetBackendConfig();
});

function usarBackend(nombre: 'n8n' | 'polo'): void {
  setBackendConfig(resolveBackendConfig({ backend: nombre }, undefined));
}

function mensajeVideo(): Message {
  return { role: 'user', type: 'video', content: CLAVE, timestamp: 1700000000000 };
}

function respuestaConError(): Message {
  return { role: 'ai', type: 'text', content: TEXTO_ERROR, timestamp: 1700000000000, isError: true };
}

async function esperar(): Promise<void> {
  await act(async () => {
    await new Promise((continuar) => setTimeout(continuar, 0));
  });
}

async function montar(message: Message): Promise<void> {
  await act(async () => {
    raiz?.render(<MessageBubble message={message} />);
  });
  await esperar();
}

function aviso(): Element | null {
  return host?.querySelector('.polo-aviso') ?? null;
}

function botonEnAviso(texto: string): HTMLButtonElement | undefined {
  return Array.from(aviso()?.querySelectorAll('button') ?? []).find((boton) => boton.textContent === texto);
}

describe('avisos de Polo en lugar de los errores', () => {
  it('[W-RED-19] con polo, la respuesta con isError se muestra como aviso con su texto', async () => {
    usarBackend('polo');
    await montar(respuestaConError());
    expect(aviso()).not.toBeNull();
    expect(aviso()?.textContent).toContain(TEXTO_ERROR);
    expect(aviso()?.querySelector('img.polo-aviso-ilustracion')).not.toBeNull();
  });

  it('[W-RED-19] con polo, el archivo vencido se muestra como aviso', async () => {
    usarBackend('polo');
    resolver.mockResolvedValue({ estado: 'vencido' });
    await montar(mensajeVideo());
    expect(aviso()?.textContent).toContain('Este archivo ya no está disponible.');
  });

  it('[W-RED-19] con polo, el archivo con error muestra Reintentar dentro del aviso y vuelve a pedir la URL', async () => {
    usarBackend('polo');
    resolver.mockResolvedValueOnce({ estado: 'error' }).mockResolvedValueOnce({ estado: 'listo', url: URL_FIRMADA });
    await montar(mensajeVideo());
    const reintentar = botonEnAviso('Reintentar');
    expect(reintentar).toBeDefined();
    act(() => {
      reintentar?.click();
    });
    await esperar();
    expect(resolver).toHaveBeenCalledTimes(2);
  });

  it('CONTROL: con n8n la respuesta con isError sigue como burbuja, sin aviso de Polo', async () => {
    usarBackend('n8n');
    await montar(respuestaConError());
    expect(aviso()).toBeNull();
    expect(host?.textContent).toContain(TEXTO_ERROR);
  });

  it('con polo, los avisos de la lista no llevan role=alert, para no anunciar el historial al cargar', async () => {
    usarBackend('polo');
    await montar(respuestaConError());
    expect(aviso()).not.toBeNull();
    expect(aviso()?.getAttribute('role')).toBeNull();
  });
});
