import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatModal } from './ChatModal';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale, t } from '../i18n';
import type { SelectedMedia } from '../types';
import plantaSvg from '../assets/planta-sin-fondo.svg?inline';

interface Opciones {
  isSending?: boolean;
  media?: SelectedMedia | null;
  progress?: number | null;
  onCancel?: () => void;
  historialAbierto?: boolean;
}

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  setLocale('es');
  vi.useFakeTimers();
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
  vi.useRealTimers();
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

function vistaChat({ isSending = false, media = null, progress = null, onCancel = vi.fn(), historialAbierto = false }: Opciones) {
  return (
    <ChatModal
      modal={{ animateIn: true, isFullscreen: false, onToggleFullscreen: vi.fn(), onMinimize: vi.fn(), onClose: vi.fn() }}
      history={{
        conversations: [],
        currentConversationId: null,
        onSelect: vi.fn(),
        onNewConversation: vi.fn(),
        onDeleteConversation: vi.fn(),
        onClearAll: vi.fn(),
        isOpen: historialAbierto,
        onToggle: vi.fn(),
        onClose: vi.fn(),
      }}
      chat={{
        visibleMessages: [],
        draftRef: { current: '' },
        isSending,
        selectedImage: null,
        onImageSelected: vi.fn(),
        onImageRemoved: vi.fn(),
        onSend: vi.fn(),
        media: { selected: media, progress, onSelected: vi.fn(), onRemoved: vi.fn(), onCancel },
      }}
      lightbox={{ src: null, onOpen: vi.fn(), onClose: vi.fn() }}
    />
  );
}

function montar(opciones: Opciones = {}): void {
  act(() => {
    raiz?.render(vistaChat(opciones));
  });
}

function avanzar(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

/** La tarjeta de Polo es el único elemento con `role="status"` del chat. */
function tarjeta(): HTMLElement | null {
  return host?.querySelector<HTMLElement>('[role="status"]') ?? null;
}

/** Los tres puntos de espera de n8n y de polo antes de los 3 s. */
function puntos(): number {
  return host?.querySelectorAll('.animate-bounce').length ?? 0;
}

function hayImagenCon(src: string): boolean {
  return Array.from(host?.querySelectorAll('img') ?? []).some((imagen) => imagen.getAttribute('src') === src);
}

describe('tarjeta de subida con polo', () => {
  it('[W-RED-16] subiendo con polo: una sola tarjeta con nombre, porcentaje, barra y Cancelar; sin chip; Cancelar llama onCancel', () => {
    usarBackend('polo');
    const onCancel = vi.fn();
    montar({ isSending: true, media: clipDeEjemplo(), progress: 0.42, onCancel });
    expect(host?.querySelectorAll('[role="status"]').length).toBe(1);
    const tarjetaSubida = tarjeta();
    expect(tarjetaSubida?.textContent).toContain('clip.mp4');
    expect(tarjetaSubida?.textContent).toContain('42 %');
    const barra = tarjetaSubida?.querySelector('[role="progressbar"]');
    expect(barra?.getAttribute('aria-valuenow')).toBe('42');
    expect(barra?.getAttribute('aria-label')).toBe(t('uploadProgressAria', { fileName: 'clip.mp4' }));
    expect(host?.textContent?.split('clip.mp4').length).toBe(2);
    expect(host?.querySelector(`button[aria-label="${t('removeFileAria')}"]`)).toBeNull();
    const cancelar = Array.from(tarjetaSubida?.querySelectorAll('button') ?? []).find((boton) => boton.getAttribute('aria-label') === t('uploadCancel'));
    act(() => {
      cancelar?.click();
    });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('subiendo sin progreso conocido: solo el nombre y la barra, sin aria-valuenow', () => {
    usarBackend('polo');
    montar({ isSending: true, media: clipDeEjemplo(), progress: null });
    expect(tarjeta()?.textContent).toContain('clip.mp4');
    expect(tarjeta()?.textContent).not.toContain('%');
    expect(tarjeta()?.querySelector('[role="progressbar"]')?.hasAttribute('aria-valuenow')).toBe(false);
  });
});

describe('tarjeta de espera con polo', () => {
  it('[W-RED-17] espera con polo: a 2999 ms puntos y sin tarjeta; a 3000 ms tarjeta con la planta y sin puntos; al responder desaparece; una segunda espera cuenta desde cero', () => {
    usarBackend('polo');
    montar({ isSending: true });
    expect(puntos()).toBe(3);
    expect(tarjeta()).toBeNull();
    avanzar(2999);
    expect(puntos()).toBe(3);
    expect(tarjeta()).toBeNull();
    avanzar(1);
    expect(puntos()).toBe(0);
    expect(tarjeta()?.textContent).toContain(t('poloWorking'));
    expect(tarjeta()?.querySelector('img')?.getAttribute('src')).toBe(plantaSvg);
    montar({ isSending: false });
    expect(tarjeta()).toBeNull();
    expect(puntos()).toBe(0);
    montar({ isSending: true });
    avanzar(2999);
    expect(tarjeta()).toBeNull();
    expect(puntos()).toBe(3);
    avanzar(1);
    expect(tarjeta()).not.toBeNull();
  });

  it('con el historial compacto abierto no se muestra la tarjeta', () => {
    usarBackend('polo');
    montar({ isSending: true, media: clipDeEjemplo(), progress: 0.1, historialAbierto: true });
    expect(tarjeta()).toBeNull();
  });
});

describe('la tarjeta queda fuera del scroll', () => {
  it('[W-RED-18] la tarjeta no es descendiente de #messages-container', () => {
    usarBackend('polo');
    montar({ isSending: true, media: clipDeEjemplo(), progress: 0.1 });
    expect(host?.querySelector('#messages-container')).not.toBeNull();
    expect(tarjeta()).not.toBeNull();
    expect(tarjeta()?.closest('#messages-container')).toBeNull();
    montar({ isSending: true });
    avanzar(3000);
    expect(tarjeta()).not.toBeNull();
    expect(tarjeta()?.closest('#messages-container')).toBeNull();
  });
});

describe('control con n8n', () => {
  it('[W-RED-20b] CONTROL con n8n: subiendo y esperando, sin tarjeta, con los puntos de hoy', () => {
    usarBackend('n8n');
    montar({ isSending: true, media: clipDeEjemplo(), progress: 0.42 });
    expect(tarjeta()).toBeNull();
    expect(host?.querySelector('[role="progressbar"]')).toBeNull();
    expect(puntos()).toBe(0);
    montar({ isSending: true });
    avanzar(3000);
    expect(tarjeta()).toBeNull();
    expect(puntos()).toBe(3);
    expect(hayImagenCon(plantaSvg)).toBe(false);
  });
});
