import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessageBubble } from './MessageBubble';
import { resolveFileUrl } from '../lib/archivosLectura';
import { setLocale } from '../i18n';
import type { Message } from '../types';

vi.mock('../lib/archivosLectura', () => ({ resolveFileUrl: vi.fn() }));

const resolver = vi.mocked(resolveFileUrl);
const CLAVE = 'media/u/c/a.mp4';
const URL_FIRMADA = 'https://cdn.ejemplo.test/media/u/c/a.mp4?firma=prueba';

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
});

function mensaje(tipo: Message['type'], extra: Partial<Message> = {}): Message {
  return { role: 'user', type: tipo, content: CLAVE, timestamp: 1700000000000, ...extra };
}

async function montar(message: Message, onImageClick = vi.fn()): Promise<void> {
  await act(async () => {
    raiz?.render(<MessageBubble message={message} onImageClick={onImageClick} />);
  });
  await esperar();
}

async function esperar(): Promise<void> {
  await act(async () => {
    await new Promise((continuar) => setTimeout(continuar, 0));
  });
}

function botonPorTexto(texto: string): HTMLButtonElement | undefined {
  return Array.from(host?.querySelectorAll('button') ?? []).find((boton) => boton.textContent === texto);
}

describe('reproducción de video con clave', () => {
  it('[W-UI-08] video con clave: controles, metadatos, URL resuelta y aria-label', async () => {
    resolver.mockResolvedValue({ estado: 'listo', url: URL_FIRMADA });
    await montar(mensaje('video'));
    expect(resolver).toHaveBeenCalledWith(CLAVE);
    const video = host?.querySelector('video');
    expect(video?.hasAttribute('controls')).toBe(true);
    expect(video?.getAttribute('preload')).toBe('metadata');
    expect(video?.getAttribute('src')).toBe(URL_FIRMADA);
    expect(video?.getAttribute('aria-label')).toBe('Video enviado');
  });

  it('[W-UI-08c] imagen con clave: se pinta con la URL resuelta y el clic llama onImageClick con ella', async () => {
    resolver.mockResolvedValue({ estado: 'listo', url: URL_FIRMADA });
    const alClicar = vi.fn();
    await montar(mensaje('image'), alClicar);
    const imagen = host?.querySelector('img');
    expect(imagen?.getAttribute('src')).toBe(URL_FIRMADA);
    act(() => {
      imagen?.click();
    });
    expect(alClicar).toHaveBeenCalledWith(URL_FIRMADA);
  });
});

describe('estados de la carga del archivo', () => {
  it('[W-UI-08d] mientras no resuelve, el contenedor lleva aria-busy="true"', async () => {
    resolver.mockReturnValue(new Promise(() => undefined));
    await montar(mensaje('video'));
    expect(host?.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('[W-UI-08e] archivo vencido: muestra que ya no está disponible', async () => {
    resolver.mockResolvedValue({ estado: 'vencido' });
    await montar(mensaje('video'));
    expect(host?.textContent).toContain('Este archivo ya no está disponible.');
  });

  it('[W-UI-08f] error: Reintentar vuelve a pedir la URL y pinta el video', async () => {
    resolver.mockResolvedValueOnce({ estado: 'error' }).mockResolvedValueOnce({ estado: 'listo', url: URL_FIRMADA });
    await montar(mensaje('video'));
    const reintentar = botonPorTexto('Reintentar');
    expect(reintentar).toBeDefined();
    act(() => {
      reintentar?.click();
    });
    await esperar();
    expect(resolver).toHaveBeenCalledTimes(2);
    expect(host?.querySelector('video')?.getAttribute('src')).toBe(URL_FIRMADA);
  });

  it('[W-UI-08g] error de reproducción del video: aparece Reintentar', async () => {
    resolver.mockResolvedValue({ estado: 'listo', url: URL_FIRMADA });
    await montar(mensaje('video'));
    const video = host?.querySelector('video');
    act(() => {
      video?.dispatchEvent(new Event('error'));
    });
    expect(botonPorTexto('Reintentar')).toBeDefined();
  });
});

describe('pie del archivo y control con URL pública', () => {
  it('[W-UI-08h] el pie aparece en el estado listo y en el vencido', async () => {
    resolver.mockResolvedValueOnce({ estado: 'listo', url: URL_FIRMADA }).mockResolvedValueOnce({ estado: 'vencido' });
    await montar(mensaje('video', { caption: 'Mi pie de foto' }));
    expect(host?.textContent).toContain('Mi pie de foto');
    await montar(mensaje('video', { caption: 'Mi pie de foto', content: 'media/u/c/otro.mp4' }));
    expect(host?.textContent).toContain('Este archivo ya no está disponible.');
    expect(host?.textContent).toContain('Mi pie de foto');
  });

  it('[W-UI-08i] CONTROL: imagen con URL https se pinta como hoy y no pide la URL', async () => {
    await montar(mensaje('image', { content: URL_FIRMADA, caption: '  ' }));
    expect(resolver).not.toHaveBeenCalled();
    const imagen = host?.querySelector('img');
    expect(imagen?.getAttribute('src')).toBe(URL_FIRMADA);
    expect(imagen?.getAttribute('alt')).toBe('Imagen enviada');
  });
});
