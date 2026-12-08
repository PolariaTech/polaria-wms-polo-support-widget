import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InputFooter, type FooterMedia } from './InputFooter';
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

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let draftRef = { current: '' };
let onSend = vi.fn();
let onSelected = vi.fn();
let onRemoved = vi.fn();
let onCancel = vi.fn();

beforeEach(() => {
  setLocale('es');
  draftRef = { current: '' };
  onSend = vi.fn();
  onSelected = vi.fn();
  onRemoved = vi.fn();
  onCancel = vi.fn();
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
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
  resetBackendConfig();
});

function usarBackend(nombre: 'n8n' | 'polo'): void {
  setBackendConfig(resolveBackendConfig({ backend: nombre }, undefined));
}

function clipDeEjemplo(): SelectedMedia {
  return {
    file: new File([new Uint8Array(2048)], 'clip.mp4', { type: 'video/mp4' }),
    tipo: 'video',
    contentType: 'video/mp4',
    name: 'clip.mp4',
    previewUrl: 'blob:prueba/clip',
  };
}

function montar(selected: SelectedMedia | null = null, isSending = false, progress: number | null = null, clave = 'a'): void {
  const media: FooterMedia = { selected, progress, onSelected, onRemoved, onCancel };
  act(() => {
    raiz?.render(
      <InputFooter
        key={clave}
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

function textarea(): HTMLTextAreaElement {
  return host?.querySelector('textarea') as HTMLTextAreaElement;
}

function botonPorEtiqueta(etiqueta: string): HTMLButtonElement | null {
  return host?.querySelector<HTMLButtonElement>(`button[aria-label="${etiqueta}"]`) ?? null;
}

function botonPorTexto(texto: string): HTMLButtonElement | undefined {
  return Array.from(host?.querySelectorAll('button') ?? []).find((boton) => boton.textContent === texto);
}

function escribir(valor: string): void {
  const area = textarea();
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(area, valor);
    area.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function clicEnviar(): void {
  act(() => {
    botonPorEtiqueta(t('sendMessageAria'))?.click();
  });
}

describe('chip del archivo', () => {
  it('[W-UI-02] muestra nombre y tamaño; sin enviar, «×» llama onRemoved; enviando con polo, sin chip ni barra ni Cancelar', () => {
    usarBackend('polo');
    montar(clipDeEjemplo());
    expect(host?.textContent).toContain('clip.mp4');
    expect(host?.textContent).toContain('2 KB');
    expect(botonPorEtiqueta(t('removeFileAria'))).not.toBeNull();
    act(() => {
      botonPorEtiqueta(t('removeFileAria'))?.click();
    });
    expect(onRemoved).toHaveBeenCalledTimes(1);

    montar(clipDeEjemplo(), true, 0.42);
    expect(botonPorEtiqueta(t('removeFileAria'))).toBeNull();
    expect(host?.querySelector('[role="progressbar"]')).toBeNull();
    expect(botonPorTexto(t('uploadCancel'))).toBeUndefined();

    montar(clipDeEjemplo(), true, null, 'b');
    expect(host?.querySelector('[role="progressbar"]')).toBeNull();
    expect(botonPorTexto(t('uploadCancel'))).toBeUndefined();
  });
});

describe('texto y envío con archivo', () => {
  it('[W-UI-15] en polo con archivo, enviar pasa el texto y el campo lo conserva; al salir el archivo con envío en curso, se vacía', () => {
    usarBackend('polo');
    montar(clipDeEjemplo());
    escribir('hola');
    clicEnviar();
    expect(onSend).toHaveBeenCalledWith('hola');
    expect(textarea().value).toBe('hola');

    montar(null, true);
    expect(textarea().value).toBe('');
  });

  it('[W-UI-15b] CONTROL: si el archivo se quita sin envío, el texto se conserva', () => {
    usarBackend('polo');
    montar(clipDeEjemplo());
    escribir('hola');
    montar(null, false);
    expect(textarea().value).toBe('hola');
  });

  it('[W-UI-15c] al remontar el texto vuelve desde el borrador, con archivo o sin él', () => {
    usarBackend('polo');
    montar(clipDeEjemplo());
    escribir('hola');
    montar(clipDeEjemplo(), false, null, 'b');
    expect(textarea().value).toBe('hola');
    montar(null, false, null, 'c');
    expect(textarea().value).toBe('hola');
  });

  it('[W-UI-15d] CONTROL: sin archivo, n8n y polo limpian el campo al enviar', () => {
    usarBackend('n8n');
    montar();
    escribir('hola');
    clicEnviar();
    expect(onSend).toHaveBeenLastCalledWith('hola');
    expect(textarea().value).toBe('');

    usarBackend('polo');
    montar(null, false, null, 'b');
    escribir('adios');
    clicEnviar();
    expect(onSend).toHaveBeenLastCalledWith('adios');
    expect(textarea().value).toBe('');
  });
});
