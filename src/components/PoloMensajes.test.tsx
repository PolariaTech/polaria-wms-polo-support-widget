import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import calmaInline from '../assets/calma.svg?inline';
import { MessagesArea } from './MessagesArea';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale } from '../i18n';
import type { Message } from '../types';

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

function montar(messages: Message[]): void {
  act(() => {
    raiz?.render(<MessagesArea messages={messages} isSending={false} onImageClick={vi.fn()} />);
  });
}

/** Cuántas veces aparece el saludo en el texto (la burbuja y PoloGreeting usan el mismo texto). */
function apariciones(texto: string): number {
  return (host?.textContent ?? '').split(texto).length - 1;
}

function hayCalma(): boolean {
  return host?.querySelector(`img[src="${calmaInline}"]`) != null;
}

const SALUDO_POLO_TITULO = 'Hola, soy Polo';
const SALUDO_POLO_PREGUNTA = '¿En qué te puedo ayudar hoy?';
const SALUDO_N8N = 'Hola, soy Mateo. ¿En qué te puedo ayudar hoy?';
const MENSAJE_PERSONA: Message = { role: 'user', type: 'text', content: 'Hola', timestamp: 1 };

describe('saludo de Polo en el chat', () => {
  it('[W-RED-13] con polo y sin mensajes muestra PoloGreeting y ninguna burbuja de saludo', () => {
    usarBackend('polo');
    montar([]);

    expect(hayCalma()).toBe(true);
    expect(apariciones(SALUDO_POLO_TITULO)).toBe(1);
    expect(apariciones(SALUDO_POLO_PREGUNTA)).toBe(1);
  });

  it('con polo y un mensaje no hay PoloGreeting; el saludo queda en su burbuja', () => {
    usarBackend('polo');
    montar([MENSAJE_PERSONA]);

    expect(hayCalma()).toBe(false);
    expect(apariciones(SALUDO_POLO_TITULO)).toBe(1);
    expect(apariciones(SALUDO_POLO_PREGUNTA)).toBe(1);
  });

  it('CONTROL n8n sin mensajes conserva la burbuja de saludo y no muestra PoloGreeting', () => {
    usarBackend('n8n');
    montar([]);

    expect(hayCalma()).toBe(false);
    expect(apariciones(SALUDO_N8N)).toBe(1);
  });
});
