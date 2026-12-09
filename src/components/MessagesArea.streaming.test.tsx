import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessagesArea } from './MessagesArea';
import { setLocale } from '../i18n';
import type { Message } from '../types';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';

interface OpcionesArea {
  messages?: Message[];
  isSending?: boolean;
  replyInProgress?: { text: string } | null;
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

function montarArea({ messages = [], isSending = false, replyInProgress }: OpcionesArea = {}): void {
  act(() => {
    raiz?.render(
      <MessagesArea messages={messages} isSending={isSending} replyInProgress={replyInProgress} onImageClick={vi.fn()} />,
    );
  });
}

/** La burbuja que crece: el único elemento con `data-reply-in-progress`. */
function burbujaEnCurso(): HTMLElement | null {
  return host?.querySelector<HTMLElement>('[data-reply-in-progress]') ?? null;
}

/** Los tres puntos del indicador de espera (`TypingIndicator`). */
function cantidadDePuntos(): number {
  return host?.querySelectorAll('.animate-bounce').length ?? 0;
}

function mensajesDeEjemplo(): Message[] {
  return [
    { role: 'user', type: 'text', content: 'Pregunta de prueba', timestamp: 1 },
    { role: 'ai', type: 'text', content: 'Respuesta anterior', timestamp: 2 },
  ];
}

describe('burbuja en curso: sin respuesta en curso', () => {
  it('[CONTROL] sin replyInProgress y con isSending sale el indicador de puntos y ninguna burbuja en curso', () => {
    usarBackend('polo');
    montarArea({ isSending: true, replyInProgress: null });
    expect(cantidadDePuntos()).toBeGreaterThan(0);
    expect(burbujaEnCurso()).toBeNull();
  });

  it('[CONTROL n8n] con n8n y sin replyInProgress nada cambia: el indicador de puntos sigue visible con isSending', () => {
    usarBackend('n8n');
    montarArea({ isSending: true });
    expect(cantidadDePuntos()).toBeGreaterThan(0);
    expect(burbujaEnCurso()).toBeNull();
  });
});

describe('burbuja en curso: texto que llega', () => {
  it('con polo, replyInProgress muestra una burbuja de la IA con el texto parcial y sin puntos', () => {
    usarBackend('polo');
    montarArea({ isSending: true, replyInProgress: { text: 'Hola, te cuento' } });
    expect(burbujaEnCurso()?.textContent).toContain('Hola, te cuento');
    expect(burbujaEnCurso()?.querySelector('.polo-burbuja')).not.toBeNull();
    expect(cantidadDePuntos()).toBe(0);
  });

  it('la burbuja en curso va después del último mensaje', () => {
    usarBackend('polo');
    montarArea({ messages: mensajesDeEjemplo(), isSending: true, replyInProgress: { text: 'Hola' } });
    const burbuja = burbujaEnCurso();
    const ultimoMensaje = Array.from(host?.querySelectorAll<HTMLElement>('#messages-column > div') ?? []).find((elemento) =>
      elemento.textContent?.includes('Respuesta anterior'),
    );
    expect(burbuja).not.toBeNull();
    expect(ultimoMensaje).toBeDefined();
    const posicion = ultimoMensaje && burbuja ? ultimoMensaje.compareDocumentPosition(burbuja) : 0;
    expect(posicion & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('la burbuja en curso va en un contenedor con aria-hidden="true" para no anunciar el texto parcial', () => {
    usarBackend('polo');
    montarArea({ isSending: true, replyInProgress: { text: 'Hola' } });
    expect(burbujaEnCurso()).not.toBeNull();
    expect(burbujaEnCurso()?.getAttribute('aria-hidden')).toBe('true');
  });

  it('la burbuja en curso no lleva hora ni botones', () => {
    usarBackend('polo');
    montarArea({ isSending: true, replyInProgress: { text: 'Hola' } });
    expect(burbujaEnCurso()).not.toBeNull();
    expect(burbujaEnCurso()?.querySelectorAll('button').length).toBe(0);
    expect(burbujaEnCurso()?.querySelector('.chat-msg-time')).toBeNull();
  });

  it('al crecer el texto, el contenedor sigue siendo el mismo nodo y muestra el texto nuevo', () => {
    usarBackend('polo');
    montarArea({ isSending: true, replyInProgress: { text: 'Hola' } });
    const contenedorAntes = burbujaEnCurso();
    expect(contenedorAntes).not.toBeNull();
    montarArea({ isSending: true, replyInProgress: { text: 'Hola, te cuento todo' } });
    const contenedorDespues = burbujaEnCurso();
    expect(contenedorDespues).toBe(contenedorAntes);
    expect(contenedorDespues?.textContent).toContain('Hola, te cuento todo');
  });
});
