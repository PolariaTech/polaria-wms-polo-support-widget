import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MediaContent } from './MediaContent';
import { resolveFileUrl } from '../lib/archivosLectura';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale } from '../i18n';

vi.mock('../lib/archivosLectura', () => ({ resolveFileUrl: vi.fn() }));

const resolver = vi.mocked(resolveFileUrl);
const CLAVE = 'media/u/c/a.jpg';
const URL_IMAGEN = 'https://ejemplo.test/a.jpg';
const TEXTO_FALLO = 'No pude cargar el archivo.';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  setLocale('es');
  resolver.mockReset();
  resolver.mockResolvedValue({ estado: 'listo', url: URL_IMAGEN });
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

/** Monta una imagen con clave de archivo, espera a que se resuelva la URL y simula que el navegador no la puede cargar. */
async function montarYFallar(): Promise<void> {
  await act(async () => {
    raiz?.render(<MediaContent tipo="image" content={CLAVE} />);
  });
  const imagen = host?.querySelector('img');
  expect(imagen).not.toBeNull();
  act(() => {
    imagen?.dispatchEvent(new Event('error'));
  });
}

function botonReintentar(): HTMLButtonElement | undefined {
  return Array.from(host?.querySelectorAll('button') ?? []).find((boton) => boton.textContent === 'Reintentar');
}

describe('archivo del historial que no carga', () => {
  it('[W-ARC-ERR-01] con polo, si la URL falla se ve «No pude cargar el archivo.» y Reintentar dentro del aviso, y al pulsarlo se vuelve a pedir la URL', async () => {
    usarBackend('polo');
    await montarYFallar();
    expect(host?.textContent).toContain(TEXTO_FALLO);
    const aviso = host?.querySelector('.polo-aviso');
    const reintentar = botonReintentar();
    expect(reintentar).toBeDefined();
    expect(aviso?.contains(reintentar ?? null)).toBe(true);
    expect(resolver).toHaveBeenCalledTimes(1);

    await act(async () => {
      reintentar?.click();
    });
    expect(resolver).toHaveBeenCalledTimes(2);
  });

  it('[W-ARC-ERR-02] con n8n, el mismo fallo muestra solo el botón Reintentar, sin ese texto', async () => {
    usarBackend('n8n');
    await montarYFallar();
    expect(host?.textContent).not.toContain(TEXTO_FALLO);
    expect(host?.querySelector('.polo-aviso')).toBeNull();
    expect(botonReintentar()).toBeDefined();
  });
});
