import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InputFooter, type FooterMedia } from './InputFooter';
import { showImageContentMismatchError } from '../lib/alerts';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale } from '../i18n';

vi.mock('../lib/alerts', () => ({
  confirmDestructiveAction: vi.fn(),
  showImageContentMismatchError: vi.fn(),
  showImageTooLargeError: vi.fn(),
  showImageTypeError: vi.fn(),
  showMediaRejection: vi.fn(),
}));

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let onImageSelected = vi.fn();

beforeEach(() => {
  setLocale('es');
  vi.mocked(showImageContentMismatchError).mockClear();
  onImageSelected = vi.fn();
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
  vi.restoreAllMocks();
  resetBackendConfig();
});

function usarBackend(nombre: 'n8n' | 'polo'): void {
  setBackendConfig(resolveBackendConfig({ backend: nombre }, undefined));
}

function montar(): void {
  const media: FooterMedia = {
    selected: null,
    progress: null,
    onSelected: vi.fn(),
    onRemoved: vi.fn(),
    onCancel: vi.fn(),
  };
  act(() => {
    raiz?.render(
      <InputFooter
        selectedImage={null}
        onImageSelected={onImageSelected}
        onImageRemoved={vi.fn()}
        onPreviewClick={vi.fn()}
        onSend={vi.fn()}
        isSending={false}
        media={media}
        draftRef={{ current: '' }}
      />,
    );
  });
}

async function vaciar(): Promise<void> {
  for (let vuelta = 0; vuelta < 5; vuelta += 1) {
    await act(async () => {
      await new Promise((resolver) => setTimeout(resolver, 0));
    });
  }
}

function entradaArchivo(): HTMLInputElement {
  return host?.querySelector('input[type="file"]') as HTMLInputElement;
}

function elegirArchivo(archivo: File): void {
  const entrada = entradaArchivo();
  Object.defineProperty(entrada, 'files', { value: [archivo], configurable: true });
  act(() => {
    entrada.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

describe('campo en n8n: lectura de la firma', () => {
  it('[W-UI-LEC-01] si el archivo no se puede leer, avisa del nombre y no selecciona la imagen', async () => {
    usarBackend('n8n');
    montar();
    const ilegible = new File([PNG], 'ilegible.png', { type: 'image/png' });
    Object.defineProperty(ilegible, 'slice', {
      value: () => ({ arrayBuffer: () => Promise.reject(new Error('ilegible')) }),
    });
    elegirArchivo(ilegible);
    await vaciar();
    expect(showImageContentMismatchError).toHaveBeenCalledWith('ilegible.png');
    expect(onImageSelected).not.toHaveBeenCalled();
  });

  it('[W-UI-LEC-02] CONTROL: un PNG válido no avisa de contenido distinto', async () => {
    usarBackend('n8n');
    montar();
    elegirArchivo(new File([PNG], 'valida.png', { type: 'image/png' }));
    await vaciar();
    expect(showImageContentMismatchError).not.toHaveBeenCalled();
  });
});
