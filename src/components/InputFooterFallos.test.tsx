import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InputFooter, type FooterMedia } from './InputFooter';
import { IMAGE_VALIDATION } from '../config';
import { showImageTooLargeError } from '../lib/alerts';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale } from '../i18n';

vi.mock('../lib/alerts', () => ({
  confirmDestructiveAction: vi.fn(),
  showImageContentMismatchError: vi.fn(),
  showImageTooLargeError: vi.fn(),
  showImageTypeError: vi.fn(),
  showMediaRejection: vi.fn(),
}));

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  setLocale('es');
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
        onImageSelected={vi.fn()}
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

function elegirArchivo(archivo: File): void {
  const entrada = host?.querySelector('input[type="file"]') as HTMLInputElement;
  Object.defineProperty(entrada, 'files', { value: [archivo], configurable: true });
  act(() => {
    entrada.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

describe('campo en n8n: fallo al validar una imagen elegida', () => {
  it('si el aviso de tamaño rechaza, el fallo queda en console.warn con el prefijo del campo', async () => {
    setBackendConfig(resolveBackendConfig({ backend: 'n8n' }, undefined));
    const espiaAviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const motivo = new Error('aviso de tamaño roto');
    vi.mocked(showImageTooLargeError).mockRejectedValueOnce(motivo);
    montar();
    const demasiadoGrande = new File(['x'], 'enorme.png', { type: 'image/png' });
    Object.defineProperty(demasiadoGrande, 'size', { value: IMAGE_VALIDATION.MAX_FILE_SIZE + 1 });
    elegirArchivo(demasiadoGrande);
    await vaciar();
    expect(espiaAviso).toHaveBeenCalledWith(expect.stringContaining('[InputFooter]'), motivo);
  });
});
