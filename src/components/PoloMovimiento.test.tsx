import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatModal } from './ChatModal';
import { MS_OCULTAR_N8N, MS_SEDA, msOcultar, sinMovimiento } from '../lib/movimiento';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale } from '../i18n';

interface Opciones {
  animateIn: boolean;
  isFullscreen: boolean;
  historyOpen?: boolean;
}

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
const matchMediaOriginal = window.matchMedia;

beforeEach(() => {
  setLocale('es');
  vi.useFakeTimers();
  reducirMovimiento(false);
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
  window.matchMedia = matchMediaOriginal;
  resetBackendConfig();
});

function reducirMovimiento(reducido: boolean): void {
  window.matchMedia = vi.fn().mockImplementation((consulta: string) => ({ matches: reducido, media: consulta })) as unknown as typeof window.matchMedia;
}

function usarBackend(nombre: 'n8n' | 'polo'): void {
  setBackendConfig(resolveBackendConfig({ backend: nombre }, undefined));
}

function montarModal({ animateIn, isFullscreen, historyOpen = false }: Opciones): void {
  act(() => {
    raiz?.render(
      <ChatModal
        modal={{ animateIn, isFullscreen, onToggleFullscreen: vi.fn(), onMinimize: vi.fn(), onClose: vi.fn() }}
        history={{
          conversations: [],
          currentConversationId: null,
          onSelect: vi.fn(),
          onNewConversation: vi.fn(),
          onDeleteConversation: vi.fn(),
          onClearAll: vi.fn(),
          isOpen: historyOpen,
          onToggle: vi.fn(),
          onClose: vi.fn(),
        }}
        chat={{
          visibleMessages: [],
          draftRef: { current: '' },
          isSending: false,
          selectedImage: null,
          onImageSelected: vi.fn(),
          onImageRemoved: vi.fn(),
          onSend: vi.fn(),
          media: { selected: null, progress: null, onSelected: vi.fn(), onRemoved: vi.fn(), onCancel: vi.fn() },
        }}
        lightbox={{ src: null, onOpen: vi.fn(), onClose: vi.fn() }}
      />,
    );
  });
}

function marco(): HTMLElement | null | undefined {
  return host?.querySelector<HTMLElement>('#chat-modal');
}

function contenedor(): HTMLElement | null | undefined {
  return host?.querySelector<HTMLElement>('#modal-container');
}

function lateral(): HTMLElement | null | undefined {
  return host?.querySelector<HTMLElement>('.polo-lateral');
}

describe('duraciones de ocultar', () => {
  it('[W-RED-44] n8n oculta en 200 ms; polo en 450 ms; polo con movimiento reducido en 0', () => {
    expect(MS_SEDA).toBe(450);
    expect(MS_OCULTAR_N8N).toBe(200);
    expect(msOcultar(false)).toBe(200);
    expect(msOcultar(true)).toBe(450);
    reducirMovimiento(true);
    expect(sinMovimiento()).toBe(true);
    expect(msOcultar(true)).toBe(0);
  });
});

describe('ventana de Polo al abrir y cerrar', () => {
  it('[W-RED-46] polo con animateIn false: #modal-container con polo-como-boton, 60px x 60px, sin scale-95 ni opacity-0, y el marco en bottom-6 right-6 aunque sea pantalla completa', () => {
    usarBackend('polo');
    montarModal({ animateIn: false, isFullscreen: true });

    expect(contenedor()).not.toBeNull();
    expect(contenedor()?.classList.contains('polo-como-boton')).toBe(true);
    expect(contenedor()?.style.width).toBe('60px');
    expect(contenedor()?.style.height).toBe('60px');
    expect(contenedor()?.classList.contains('scale-95')).toBe(false);
    expect(contenedor()?.classList.contains('opacity-0')).toBe(false);
    expect(marco()?.classList.contains('polo-marco')).toBe(true);
    expect(marco()?.classList.contains('bottom-6')).toBe(true);
    expect(marco()?.classList.contains('right-6')).toBe(true);
  });

  it('CONTROL n8n con animateIn false: conserva scale-95 y opacity-0 y el marco no lleva polo-marco', () => {
    usarBackend('n8n');
    montarModal({ animateIn: false, isFullscreen: false });

    expect(contenedor()).not.toBeNull();
    expect(contenedor()?.classList.contains('scale-95')).toBe(true);
    expect(contenedor()?.classList.contains('opacity-0')).toBe(true);
    expect(contenedor()?.classList.contains('polo-como-boton')).toBe(false);
    expect(marco()?.classList.contains('polo-marco')).toBe(false);
  });

  it('[W-RED-47] polo abierto en pantalla completa: marco en bottom-[14px] right-[14px], contenedor sin polo-como-boton y contenido con polo-contenido', () => {
    usarBackend('polo');
    montarModal({ animateIn: true, isFullscreen: true });

    expect(marco()).not.toBeNull();
    expect(marco()?.classList.contains('bottom-[14px]')).toBe(true);
    expect(marco()?.classList.contains('right-[14px]')).toBe(true);
    expect(marco()?.classList.contains('inset-[14px]')).toBe(false);
    expect(contenedor()?.classList.contains('polo-como-boton')).toBe(false);
    expect(host?.querySelector('#chat-scale-root')?.classList.contains('polo-contenido')).toBe(true);
  });
});

describe('historial lateral de Polo', () => {
  it('[W-RED-48] polo: al pasar de pantalla completa a compacta el lateral sigue montado con polo-lateral-saliendo y desaparece a los 450 ms', () => {
    usarBackend('polo');
    montarModal({ animateIn: true, isFullscreen: true, historyOpen: true });
    expect(lateral()).not.toBeNull();

    montarModal({ animateIn: true, isFullscreen: false, historyOpen: false });
    expect(lateral()).not.toBeNull();
    expect(lateral()?.classList.contains('polo-lateral-saliendo')).toBe(true);

    act(() => {
      vi.advanceTimersByTime(449);
    });
    expect(lateral()).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(lateral()).toBeNull();
  });
});
