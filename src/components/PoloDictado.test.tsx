import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatModal } from './ChatModal';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale, t } from '../i18n';
import { FakeSpeechRecognition, instalarFakeSpeech, quitarFakeSpeech } from '../test/fakeSpeechRecognition';

interface Opciones {
  isSending?: boolean;
  historialAbierto?: boolean;
}

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let creadas: FakeSpeechRecognition[] = [];
let onSend = vi.fn<(texto: string) => void>();
let onMinimize = vi.fn<() => void>();

function usarBackend(nombre: 'n8n' | 'polo'): void {
  setBackendConfig(resolveBackendConfig({ backend: nombre }, undefined));
}

function instalarDictado(): void {
  creadas = instalarFakeSpeech('SpeechRecognition', true);
}

function vistaChat({ isSending = false, historialAbierto = false }: Opciones = {}) {
  return (
    <ChatModal
      modal={{ animateIn: true, isFullscreen: false, onToggleFullscreen: vi.fn(), onMinimize, onClose: vi.fn() }}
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
        onSend,
        media: { selected: null, progress: null, onSelected: vi.fn(), onRemoved: vi.fn(), onCancel: vi.fn() },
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

function boton(etiqueta: string): HTMLButtonElement | null {
  return host?.querySelector<HTMLButtonElement>(`button[aria-label="${etiqueta}"]`) ?? null;
}

function botonConTexto(texto: string): HTMLButtonElement {
  const encontrado = Array.from(host?.querySelectorAll<HTMLButtonElement>('button') ?? []).find(
    (elemento) => elemento.textContent === texto,
  );
  if (!encontrado) throw new Error(`no hay botón con el texto «${texto}»`);
  return encontrado;
}

function textarea(): HTMLTextAreaElement | null {
  return host?.querySelector<HTMLTextAreaElement>('textarea') ?? null;
}

function encabezado(): string {
  return host?.querySelector('#chat-dialog-title')?.parentElement?.textContent ?? '';
}

function escribir(valor: string): void {
  const asignar = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
  act(() => {
    if (textarea()) asignar?.call(textarea(), valor);
    textarea()?.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function pulsar(elemento: HTMLElement | null): void {
  act(() => {
    elemento?.click();
  });
}

function pulsarEscape(objetivo: HTMLElement): void {
  act(() => {
    objetivo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  });
}

function ultima(): FakeSpeechRecognition {
  const reconocimiento = creadas.at(-1);
  if (!reconocimiento) throw new Error('no hay reconocimiento creado');
  return reconocimiento;
}

function emitir(accion: (reconocimiento: FakeSpeechRecognition) => void): void {
  act(() => {
    accion(ultima());
  });
}

function tocarMicrofono(): void {
  pulsar(boton(t('dictationStart')));
}

beforeEach(() => {
  setLocale('es');
  onSend = vi.fn<(texto: string) => void>();
  onMinimize = vi.fn<() => void>();
  creadas = [];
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
  quitarFakeSpeech();
  resetBackendConfig();
});

describe('micrófono del campo', () => {
  it('[W-DIC-16] sin dictado disponible no hay botón del micrófono', () => {
    usarBackend('polo');
    montar();
    expect(textarea()).not.toBeNull();
    expect(boton(t('dictationStart'))).toBeNull();
  });

  it('[W-DIC-16] CONTROL: con n8n y dictado disponible tampoco hay botón del micrófono', () => {
    instalarDictado();
    usarBackend('n8n');
    montar();
    expect(boton(t('attachImageAria'))).not.toBeNull();
    expect(boton(t('dictationStart'))).toBeNull();
  });

  it('[W-DIC-23] con isSending el micrófono está deshabilitado', () => {
    instalarDictado();
    usarBackend('polo');
    montar({ isSending: true });
    const microfono = boton(t('dictationStart'));
    expect(microfono).not.toBeNull();
    expect(microfono?.disabled).toBe(true);
  });
});

describe('escucha en polo: panel y estado', () => {
  it('[W-DIC-17] al tocar el micrófono aparece el panel, desaparece el campo y el encabezado dice «Escuchando»; al terminar vuelve «En línea»', () => {
    instalarDictado();
    usarBackend('polo');
    montar();
    tocarMicrofono();

    expect(boton(t('dictationCancel'))).not.toBeNull();
    expect(textarea()).toBeNull();
    expect(boton(t('attachFileAria'))).toBeNull();
    expect(boton(t('sendMessageAria'))).toBeNull();
    expect(boton(t('dictationStart'))).toBeNull();
    expect(encabezado()).toContain(t('dictationListening'));
    expect(encabezado()).not.toContain('En línea');

    pulsar(botonConTexto(t('dictationDone')));
    emitir((reconocimiento) => reconocimiento.emitirFin());
    expect(textarea()).not.toBeNull();
    expect(encabezado()).toContain('En línea');
    expect(encabezado()).not.toContain(t('dictationListening'));
  });
});

describe('escucha en polo: texto dictado', () => {
  it('[W-DIC-18] con «Hola» escrito y el dictado «cómo va?», «Listo» deja «Hola ¿cómo va?» y no envía', () => {
    instalarDictado();
    usarBackend('polo');
    montar();
    escribir('Hola');
    tocarMicrofono();
    emitir((reconocimiento) => reconocimiento.oir('cómo va?', true));
    pulsar(botonConTexto(t('dictationDone')));
    emitir((reconocimiento) => reconocimiento.emitirFin());

    expect(textarea()?.value).toBe('Hola ¿cómo va?');
    expect(onSend).not.toHaveBeenCalled();
  });
});

describe('escucha en polo: cancelación y Escape', () => {
  it('[W-DIC-19] cancelar descarta lo dictado y conserva lo escrito', () => {
    instalarDictado();
    usarBackend('polo');
    montar();
    escribir('Hola');
    tocarMicrofono();
    emitir((reconocimiento) => reconocimiento.oir('mañana', true));
    pulsar(boton(t('dictationCancel')));

    expect(textarea()?.value).toBe('Hola');
    expect(ultima().llamadas).toContain('abort');
    expect(onSend).not.toHaveBeenCalled();
  });

  it('[W-DIC-19] Escape escuchando descarta lo dictado, conserva lo escrito y no minimiza el chat', () => {
    instalarDictado();
    usarBackend('polo');
    montar();
    escribir('Hola');
    tocarMicrofono();
    emitir((reconocimiento) => reconocimiento.oir('mañana', true));
    pulsarEscape(botonConTexto(t('dictationDone')));

    expect(textarea()?.value).toBe('Hola');
    expect(ultima().llamadas).toContain('abort');
    expect(onMinimize).not.toHaveBeenCalled();
  });

  it('[W-DIC-19] CONTROL: Escape sin escuchar sí minimiza el chat', () => {
    usarBackend('polo');
    montar();
    const campo = textarea();
    if (!campo) throw new Error('no hay campo de texto');
    pulsarEscape(campo);
    expect(onMinimize).toHaveBeenCalledTimes(1);
  });
});

describe('escucha en polo: desmontaje', () => {
  it('[W-DIC-22] al desmontar el pie se llama abort() y el encabezado vuelve a «En línea»', () => {
    instalarDictado();
    usarBackend('polo');
    montar();
    tocarMicrofono();
    expect(encabezado()).toContain(t('dictationListening'));

    montar({ historialAbierto: true });
    expect(ultima().llamadas).toContain('abort');
    expect(encabezado()).toContain('En línea');
    expect(encabezado()).not.toContain(t('dictationListening'));
  });
});
