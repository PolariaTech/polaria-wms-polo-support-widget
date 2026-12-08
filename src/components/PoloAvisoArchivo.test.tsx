import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PoloComposer } from './PoloComposer';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { quitarAviso } from '../lib/poloAlerts';
import { setLocale } from '../i18n';

const { disparar } = vi.hoisted(() => ({ disparar: vi.fn(() => Promise.resolve()) }));
vi.mock('sweetalert2', () => ({ default: { fire: disparar } }));

const AVISO_TIPO = 'No puedo recibir «clip.exe». Acepto imágenes y videos MP4 o MOV.';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  setLocale('es');
  disparar.mockClear();
  setBackendConfig(resolveBackendConfig({ backend: 'polo' }, undefined));
  host = document.createElement('div');
  document.body.appendChild(host);
  raiz = createRoot(host);
  act(() => {
    raiz?.render(
      <PoloComposer
        isSending={false}
        media={{ selected: null, progress: null, onSelected: vi.fn(), onRemoved: vi.fn(), onCancel: vi.fn() }}
        draftRef={{ current: '' }}
        onSend={vi.fn()}
        onPreviewClick={vi.fn()}
      />,
    );
  });
});

afterEach(() => {
  act(() => {
    quitarAviso();
    raiz?.unmount();
  });
  raiz = null;
  host?.remove();
  host = null;
  resetBackendConfig();
});

function avisoVisible(): string | null {
  return host?.querySelector('[role="alert"]')?.textContent ?? null;
}

function textarea(): HTMLTextAreaElement {
  return host?.querySelector('textarea') as HTMLTextAreaElement;
}

describe('aviso de archivo no permitido en Polo', () => {
  it('[W-ALE-11] un archivo no permitido muestra el aviso sobre el campo, sin Swal, y desaparece al escribir', async () => {
    const entrada = host?.querySelector('input[type="file"]') as HTMLInputElement;
    const archivo = new File(['x'], 'clip.exe', { type: 'application/x-msdownload' });
    Object.defineProperty(entrada, 'files', { value: [archivo], configurable: true });
    await act(async () => {
      entrada.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(avisoVisible()).toBe(AVISO_TIPO);
    expect(disparar).not.toHaveBeenCalled();

    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(textarea(), 'hola');
      textarea().dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(avisoVisible()).toBeNull();
    expect(disparar).not.toHaveBeenCalled();
  });
});
