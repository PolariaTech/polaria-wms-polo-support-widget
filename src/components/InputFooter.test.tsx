import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InputFooter, type FooterMedia } from './InputFooter';
import { IMAGE_VALIDATION } from '../config';
import { confirmDestructiveAction, showMediaRejection } from '../lib/alerts';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import type { SelectedMedia } from '../types';
import { setLocale, t } from '../i18n';

vi.mock('../lib/alerts', () => ({
  confirmDestructiveAction: vi.fn(),
  showImageContentMismatchError: vi.fn(),
  showImageTooLargeError: vi.fn(),
  showImageTypeError: vi.fn(),
  showMediaRejection: vi.fn(),
}));

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let draftRef = { current: '' };
let onSend = vi.fn();
let onSelected = vi.fn();
let onRemoved = vi.fn();
let onCancel = vi.fn();
const revocar = vi.fn();

beforeEach(() => {
  setLocale('es');
  draftRef = { current: '' };
  onSend = vi.fn();
  onSelected = vi.fn();
  onRemoved = vi.fn();
  onCancel = vi.fn();
  let contador = 0;
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:prueba/${(contador += 1)}`);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(revocar);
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
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  revocar.mockClear();
  resetBackendConfig();
});

function usarBackend(nombre: 'n8n' | 'polo'): void {
  setBackendConfig(resolveBackendConfig({ backend: nombre }, undefined));
}

function montar(selected: SelectedMedia | null = null, isSending = false, progress: number | null = null): void {
  const media: FooterMedia = { selected, progress, onSelected, onRemoved, onCancel };
  act(() => {
    raiz?.render(
      <InputFooter
        selectedImage={null}
        onImageSelected={vi.fn()}
        onImageRemoved={vi.fn()}
        onPreviewClick={vi.fn()}
        onSend={onSend}
        isSending={isSending}
        media={media}
        draftRef={draftRef}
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

function textarea(): HTMLTextAreaElement {
  return host?.querySelector('textarea') as HTMLTextAreaElement;
}

function botonPorEtiqueta(etiqueta: string): HTMLButtonElement | null {
  return host?.querySelector<HTMLButtonElement>(`button[aria-label="${etiqueta}"]`) ?? null;
}

function entradaArchivo(): HTMLInputElement {
  return host?.querySelector('input[type="file"]') as HTMLInputElement;
}

function pegar(items: { type: string; getAsFile: () => File | null }[]): Event {
  const evento = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(evento, 'clipboardData', { value: { items } });
  act(() => {
    textarea().dispatchEvent(evento);
  });
  return evento;
}

function elegirArchivo(archivo: File): void {
  const entrada = entradaArchivo();
  Object.defineProperty(entrada, 'files', { value: [archivo], configurable: true });
  act(() => {
    entrada.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function jpeg(nombre: string): File {
  return new File([JPEG], nombre, { type: 'image/jpeg' });
}

describe('campo en n8n', () => {
  it('[W-UI-01] CONTROL: n8n muestra el botón de imagen con su accept, sin «+» ni micrófono', () => {
    usarBackend('n8n');
    montar();
    expect(botonPorEtiqueta(t('attachImageAria'))).not.toBeNull();
    expect(entradaArchivo().accept).toBe(IMAGE_VALIDATION.ALLOWED_TYPES.join(','));
    expect(botonPorEtiqueta(t('attachFileAria'))).toBeNull();
  });
});

describe('campo en polo', () => {
  it('[W-UI-01b] polo muestra «+» y no el botón de imagen', () => {
    usarBackend('polo');
    montar();
    expect(botonPorEtiqueta(t('attachFileAria'))).not.toBeNull();
    expect(botonPorEtiqueta(t('attachImageAria'))).toBeNull();
  });
});

describe('campo en polo: archivo', () => {
  it('[W-UI-03] valida el archivo, pide confirmación al reemplazar y revoca la URL anterior', async () => {
    usarBackend('polo');
    montar();
    const falso = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0, 0, 0, 0])], 'foto.jpg', {
      type: 'image/jpeg',
    });
    elegirArchivo(falso);
    await vaciar();
    expect(showMediaRejection).toHaveBeenCalledWith(expect.objectContaining({ reason: 'mismatch', fileName: 'foto.jpg' }));
    expect(onSelected).not.toHaveBeenCalled();

    elegirArchivo(jpeg('primera.jpg'));
    await vaciar();
    expect(onSelected).toHaveBeenCalledTimes(1);
    const previa = onSelected.mock.calls[0]?.[0] as SelectedMedia;

    montar(previa);
    vi.mocked(confirmDestructiveAction).mockResolvedValueOnce(false);
    elegirArchivo(jpeg('segunda.jpg'));
    await vaciar();
    expect(confirmDestructiveAction).toHaveBeenLastCalledWith('Reemplazar archivo adjunto', expect.any(String), 'Reemplazar');
    expect(onSelected).toHaveBeenCalledTimes(1);
    expect(revocar).not.toHaveBeenCalled();

    vi.mocked(confirmDestructiveAction).mockResolvedValueOnce(true);
    elegirArchivo(jpeg('segunda.jpg'));
    await vaciar();
    expect(onSelected).toHaveBeenCalledTimes(2);
    expect(revocar).toHaveBeenCalledWith(previa.previewUrl);
  });
});

describe('campo en polo: pegado', () => {
  it('[W-UI-03b] pegar una imagen elige el archivo; CONTROL: pegar texto no hace nada', async () => {
    usarBackend('polo');
    montar();
    const imagen = jpeg('pegada.jpg');
    pegar([{ type: 'image/jpeg', getAsFile: () => imagen }]);
    await vaciar();
    expect(onSelected).toHaveBeenCalledTimes(1);

    const texto = pegar([{ type: 'text/plain', getAsFile: () => null }]);
    await vaciar();
    expect(texto.defaultPrevented).toBe(false);
    expect(onSelected).toHaveBeenCalledTimes(1);
  });

  it('[W-RED-02] polo: ningún input de archivo del pie ni del menú acepta audio', () => {
    usarBackend('polo');
    montar();
    const aceptados = (): string[] =>
      Array.from(host?.querySelectorAll<HTMLInputElement>('input[type="file"]') ?? []).map((entrada) => entrada.accept);
    const opcionesMenu = (): HTMLButtonElement[] =>
      Array.from(host?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
    const abrirMenu = (): void => {
      act(() => {
        botonPorEtiqueta(t('attachFileAria'))?.click();
      });
    };

    abrirMenu();
    const total = opcionesMenu().length;
    expect(total).toBeGreaterThan(0);
    const vistos: string[] = [];
    for (let indice = 0; indice < total; indice += 1) {
      if (indice > 0) abrirMenu();
      act(() => {
        opcionesMenu()[indice]?.click();
      });
      vistos.push(...aceptados());
    }
    expect(vistos).toHaveLength(total);
    expect(vistos.every((accept) => !accept.includes('audio'))).toBe(true);
  });
});
