import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AttachMenu } from './AttachMenu';
import { resetBackendConfig } from '../lib/backendConfig';
import { setLocale } from '../i18n';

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

async function vaciar(): Promise<void> {
  for (let vuelta = 0; vuelta < 5; vuelta += 1) {
    await act(async () => {
      await new Promise((resolver) => setTimeout(resolver, 0));
    });
  }
}

describe('menú de adjuntar: fallo de onFile', () => {
  it('si onFile rechaza, el fallo queda en console.warn con el prefijo del menú', async () => {
    const espiaAviso = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const motivo = new Error('adjuntar roto');
    const onFile = vi.fn().mockRejectedValueOnce(motivo);
    act(() => {
      raiz?.render(<AttachMenu disabled={false} onFile={onFile} />);
    });
    const entrada = host?.querySelector('input[type="file"]') as HTMLInputElement;
    const archivo = new File(['x'], 'foto.jpg', { type: 'image/jpeg' });
    Object.defineProperty(entrada, 'files', { value: [archivo], configurable: true });
    act(() => {
      entrada.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await vaciar();
    expect(espiaAviso).toHaveBeenCalledWith(expect.stringContaining('[AttachMenu]'), motivo);
  });
});
