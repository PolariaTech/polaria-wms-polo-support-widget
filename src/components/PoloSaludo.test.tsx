import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MessagesArea } from './MessagesArea';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import { setLocale, t } from '../i18n';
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
  setLocale('es');
});

function usarBackend(nombre: 'n8n' | 'polo'): void {
  setBackendConfig(resolveBackendConfig({ backend: nombre }, undefined));
}

function montar(messages: Message[]): void {
  act(() => {
    raiz?.render(<MessagesArea messages={messages} isSending={false} onImageClick={() => {}} />);
  });
}

/** Hoja del DOM (sin hijos) cuyo texto es exactamente `texto`. */
function hojaCon(texto: string): Element | null {
  return Array.from(host?.querySelectorAll('*') ?? []).find(
    (elemento) => elemento.children.length === 0 && elemento.textContent === texto,
  ) ?? null;
}

/** Hoja del DOM (sin hijos) cuyo texto contiene `fragmento`. */
function hojaQueContiene(fragmento: string): Element | null {
  return Array.from(host?.querySelectorAll('*') ?? []).find(
    (elemento) => elemento.children.length === 0 && (elemento.textContent ?? '').includes(fragmento),
  ) ?? null;
}

const MENSAJE_PERSONA: Message = { role: 'user', type: 'text', content: 'Hola', timestamp: 1 };
const TITULO_POLO = 'Hola, soy Polo';
const PREGUNTA = '¿En qué te puedo ayudar hoy?';
const SALUDO_N8N = 'Hola, soy Mateo. ¿En qué te puedo ayudar hoy?';

describe('saludo de Polo en dos líneas', () => {
  it('[W-RED-28] chat vacío con polo: «Hola, soy Polo» y la pregunta están en elementos distintos', () => {
    usarBackend('polo');
    setLocale('es');
    montar([]);

    const titulo = hojaCon(TITULO_POLO);
    const pregunta = hojaCon(PREGUNTA);
    expect(titulo).not.toBeNull();
    expect(pregunta).not.toBeNull();
    expect(titulo).not.toBe(pregunta);
  });

  it('[W-RED-29] con polo y mensajes, la burbuja del saludo tiene las dos frases en líneas distintas', () => {
    usarBackend('polo');
    setLocale('es');
    montar([MENSAJE_PERSONA]);

    const burbuja = hojaQueContiene(TITULO_POLO);
    expect(burbuja).not.toBeNull();
    expect(burbuja?.textContent?.split('\n')).toEqual([TITULO_POLO, PREGUNTA]);
  });

  it('[W-RED-30] CONTROL n8n: el saludo es el texto único de greeting', () => {
    usarBackend('n8n');
    setLocale('es');
    montar([]);

    expect(t('greeting')).toBe(SALUDO_N8N);
    expect(hojaCon(SALUDO_N8N)).not.toBeNull();
  });

  it('[W-RED-31] las claves greetingTitle y greetingQuestion existen en es y en', () => {
    usarBackend('polo');
    setLocale('es');
    expect(t('greetingTitle')).toBe('Hola, soy Polo');
    expect(t('greetingQuestion')).toBe('¿En qué te puedo ayudar hoy?');
    setLocale('en');
    expect(t('greetingTitle')).toBe("Hi, I'm Polo");
    expect(t('greetingQuestion')).toBe('How can I help you today?');
  });
});
