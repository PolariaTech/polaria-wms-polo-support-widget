import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatModal } from './ChatModal';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale, t } from '../i18n';

interface OpcionesChat {
  isSending?: boolean;
  isWorking?: boolean;
  replyInProgress?: { convId: string; text: string } | null;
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

function vistaChat({ isSending = true, isWorking = false, replyInProgress = null }: OpcionesChat) {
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
        isOpen: false,
        onToggle: vi.fn(),
        onClose: vi.fn(),
      }}
      chat={{
        visibleMessages: [],
        draftRef: { current: '' },
        isSending,
        isWorking,
        replyInProgress,
        selectedImage: null,
        onImageSelected: vi.fn(),
        onImageRemoved: vi.fn(),
        onSend: vi.fn(),
        media: { selected: null, progress: null, onSelected: vi.fn(), onRemoved: vi.fn(), onCancel: vi.fn() },
      }}
      lightbox={{ src: null, onOpen: vi.fn(), onClose: vi.fn() }}
    />
  );
}

function montar(opciones: OpcionesChat = {}): void {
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

function tarjetaDeEspera(): HTMLElement | null {
  const candidata = tarjeta();
  return candidata?.textContent?.includes(t('poloWorking')) ? candidata : null;
}

describe('tarjeta de Polo cuando llega el evento working', () => {
  it('con polo, isWorking muestra la tarjeta de espera al momento y la zona de mensajes lleva polo-con-tarjeta', () => {
    usarBackend('polo');
    montar({ isSending: true, isWorking: true, replyInProgress: null });
    expect(tarjetaDeEspera()).not.toBeNull();
    const zonaDeMensajes = host?.querySelector('#messages-container')?.parentElement;
    expect(zonaDeMensajes?.classList.contains('polo-con-tarjeta')).toBe(true);
  });

  it('cuando llega el siguiente fragmento de texto, la tarjeta de espera ya no está', () => {
    usarBackend('polo');
    montar({ isSending: true, isWorking: true, replyInProgress: null });
    expect(tarjetaDeEspera()).not.toBeNull();
    montar({ isSending: true, isWorking: false, replyInProgress: { convId: 'c1', text: 'Hola' } });
    expect(tarjetaDeEspera()).toBeNull();
  });

  it('[temporizador] sin evento working, la tarjeta no aparece aunque pasen 30000 ms', () => {
    usarBackend('polo');
    montar({ isSending: true, replyInProgress: null });
    avanzar(30000);
    expect(tarjetaDeEspera()).toBeNull();
  });

  it('[temporizador] con respuesta en curso, la tarjeta no aparece aunque pasen 5000 ms', () => {
    usarBackend('polo');
    montar({ isSending: true, replyInProgress: { convId: 'c1', text: 'Hola' } });
    avanzar(5000);
    expect(tarjetaDeEspera()).toBeNull();
  });

  it('[CONTROL n8n] con n8n y isWorking, no se pinta la tarjeta de Polo', () => {
    usarBackend('n8n');
    montar({ isSending: true, isWorking: true, replyInProgress: null });
    expect(tarjeta()).toBeNull();
  });

  it('cuando termina el envío, isWorking colgado no pinta la tarjeta', () => {
    usarBackend('polo');
    montar({ isSending: false, isWorking: true, replyInProgress: null });
    expect(tarjeta()).toBeNull();
  });
});
