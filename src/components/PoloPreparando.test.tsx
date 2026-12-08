import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MediaContent } from './MediaContent';
import { resolveFileUrl } from '../lib/archivosLectura';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale, t } from '../i18n';

vi.mock('../lib/archivosLectura', () => ({ resolveFileUrl: vi.fn() }));

const resolver = vi.mocked(resolveFileUrl);
const CLAVE = 'media/u/c/a.mp4';
const TEXTO_PREPARANDO = 'Preparando tu archivo…';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  setLocale('es');
  resolver.mockReset();
  resolver.mockReturnValue(new Promise(() => undefined));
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

function montar(): void {
  act(() => {
    raiz?.render(<MediaContent tipo="video" content={CLAVE} />);
  });
}

describe('preparación del archivo remoto', () => {
  it('[W-RED-21] con polo, mientras se prepara solo se lee «Preparando tu archivo…», sin imagen ni animación', () => {
    usarBackend('polo');
    montar();
    expect(host?.querySelector('[aria-busy="true"]')?.textContent).toBe(TEXTO_PREPARANDO);
    expect(host?.querySelector('img')).toBeNull();
    expect(host?.querySelector('svg')).toBeNull();
  });

  it('CONTROL: con n8n la preparación pinta la animación de Polo, como hoy', () => {
    usarBackend('n8n');
    montar();
    expect(host?.querySelector('[aria-busy="true"] img')).not.toBeNull();
    expect(host?.querySelector('[aria-busy="true"]')?.textContent).toContain(TEXTO_PREPARANDO);
  });

  it('[W-RED-21] la clave filePreparing existe en es y en', () => {
    setLocale('es');
    expect(t('filePreparing')).toBe('Preparando tu archivo…');
    setLocale('en');
    expect(t('filePreparing')).toBe('Getting your file ready…');
  });
});
