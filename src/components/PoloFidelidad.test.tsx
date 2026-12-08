import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatModal } from './ChatModal';
import { tamanoCompacto } from '../config';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale, t } from '../i18n';
import type { Message, SelectedMedia } from '../types';

interface Opciones {
  mensajes?: Message[];
  isSending?: boolean;
  media?: SelectedMedia | null;
  progress?: number | null;
  onCancel?: () => void;
}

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
  resetBackendConfig();
});

function usarBackend(nombre: 'n8n' | 'polo'): void {
  setBackendConfig(resolveBackendConfig({ backend: nombre }, undefined));
}

function mensajeDeEjemplo(): Message {
  return { role: 'user', type: 'text', content: 'hola', timestamp: 1 };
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

function vistaChat({ mensajes = [], isSending = false, media = null, progress = null, onCancel = vi.fn() }: Opciones) {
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
        visibleMessages: mensajes,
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

function columna(): HTMLElement | null {
  return host?.querySelector<HTMLElement>('#messages-column') ?? null;
}

function tarjeta(): HTMLElement | null {
  return host?.querySelector<HTMLElement>('[role="status"]') ?? null;
}

// happy-dom descarta `min(...)` al asignar style.width, así que el tamaño se afirma sobre tamanoCompacto (usado por ChatModal).
describe('ventana compacta', () => {
  it('[W-RED-39] con polo la ventana compacta pide 340px y 480px', () => {
    expect(tamanoCompacto(true)).toEqual({ width: 'min(340px, calc(100vw - 3rem))', height: 'min(480px, calc(100vh - 3rem))' });
  });

  it('CONTROL con n8n la ventana sigue en 320px y 420px', () => {
    expect(tamanoCompacto(false)).toEqual({ width: 'min(320px, calc(100vw - 3rem))', height: 'min(420px, calc(100vh - 3rem))' });
  });
});

describe('columna de mensajes', () => {
  it('[W-RED-40] con polo y mensajes la columna lleva la clase que la ancla abajo; sin mensajes mantiene el centrado del saludo', () => {
    usarBackend('polo');
    montar({ mensajes: [mensajeDeEjemplo()] });
    expect(columna()?.classList.contains('polo-anclada-abajo')).toBe(true);
    montar({ mensajes: [] });
    expect(columna()?.classList.contains('polo-anclada-abajo')).toBe(false);
    expect(columna()?.classList.contains('justify-center')).toBe(true);
  });

  it('CONTROL con n8n la columna no lleva la clase que la ancla abajo', () => {
    usarBackend('n8n');
    montar({ mensajes: [mensajeDeEjemplo()] });
    expect(columna()?.classList.contains('polo-anclada-abajo')).toBe(false);
  });
});

describe('tarjeta de subida con polo', () => {
  it('[W-RED-41] con polo, la tarjeta en subida tiene un botón con aria-label «Cancelar», sin texto visible, que llama onCancel', () => {
    usarBackend('polo');
    const onCancel = vi.fn();
    montar({ isSending: true, media: clipDeEjemplo(), progress: 0.42, onCancel });
    const boton = tarjeta()?.querySelector<HTMLButtonElement>(`button[aria-label="${t('uploadCancel')}"]`);
    expect(boton).toBeTruthy();
    expect(boton?.textContent).toBe('');
    act(() => {
      boton?.click();
    });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

function respuestaDePolo(timestamp: number): Message {
  return { role: 'ai', type: 'text', content: 'respuesta-prueba-polo', timestamp };
}

function filaDeRespuesta(): HTMLElement | null {
  const hora = host?.querySelector<HTMLElement>('.chat-msg-time');
  return hora?.parentElement?.parentElement ?? null;
}

describe('avatar de Polo junto a la hora', () => {
  it('[W-RED-43] con polo, un mensaje de Polo con hora lleva la fila polo-fila-con-hora y el avatar polo-avatar-mensaje; sin hora no lleva polo-fila-con-hora', () => {
    usarBackend('polo');
    montar({ mensajes: [respuestaDePolo(1700000000000)] });
    expect(filaDeRespuesta()?.classList.contains('polo-fila-con-hora')).toBe(true);
    expect(filaDeRespuesta()?.querySelector('.polo-avatar-mensaje')).not.toBeNull();
    montar({ mensajes: [respuestaDePolo(0)] });
    expect(host?.textContent).toContain('respuesta-prueba-polo');
    expect(host?.querySelector('.polo-fila-con-hora')).toBeNull();
  });

  it('CONTROL con n8n la fila no lleva polo-fila-con-hora ni el avatar polo-avatar-mensaje', () => {
    usarBackend('n8n');
    montar({ mensajes: [respuestaDePolo(1700000000000)] });
    expect(host?.textContent).toContain('respuesta-prueba-polo');
    expect(host?.querySelector('.polo-fila-con-hora')).toBeNull();
    expect(host?.querySelector('.polo-avatar-mensaje')).toBeNull();
  });
});

describe('menú «+» con polo', () => {
  it('CONTROL [W-RED-42] con el menú abierto el «+» queda marcado con aria-expanded true', () => {
    usarBackend('polo');
    montar();
    const mas = host?.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]');
    expect(mas?.getAttribute('aria-expanded')).toBe('false');
    act(() => {
      mas?.click();
    });
    expect(host?.querySelector('button[aria-haspopup="menu"]')?.getAttribute('aria-expanded')).toBe('true');
  });
});
