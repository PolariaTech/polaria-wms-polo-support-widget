import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MessagesArea } from './MessagesArea';
import { setLocale } from '../i18n';
import { clearCards, setCard } from '../lib/cardStore';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import type { CardList, Message } from '../types';

const MARCA_RESPUESTA = 10;
const MARCA_PREGUNTA = 20;
const TARJETA: CardList = {
  type: 'list',
  hasMore: false,
  items: [
    { key: 'POL-1', title: 'Revisar la orden de compra', state: { label: 'En progreso', rank: 2 }, assignment: null, estimate: null },
    { key: 'POL-2', title: 'Corregir el total del pedido', state: { label: 'Completada', rank: 5 }, assignment: null, estimate: null },
  ],
};

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  setLocale('es');
  setBackendConfig(resolveBackendConfig({ backend: 'polo', messagesUrl: 'https://api.polaria.tech/webhook/mateo-support' }, undefined));
  host = document.createElement('div');
  document.body.appendChild(host);
  raiz = createRoot(host);
  setCard(MARCA_RESPUESTA, TARJETA);
});

afterEach(() => {
  act(() => {
    raiz?.unmount();
  });
  raiz = null;
  host?.remove();
  host = null;
  clearCards();
  resetBackendConfig();
  vi.restoreAllMocks();
});

function respuestaConTarjeta(): Message {
  return { role: 'ai', type: 'text', content: 'Te muestro tus solicitudes', timestamp: MARCA_RESPUESTA };
}

function preguntaDeUsuario(marca: number): Message {
  return { role: 'user', type: 'text', content: 'Quiero el estado', timestamp: marca };
}

function montarArea(messages: Message[]): void {
  act(() => {
    raiz?.render(<MessagesArea messages={messages} isSending={false} onImageClick={vi.fn()} />);
  });
}

function filas(): HTMLButtonElement[] {
  return Array.from(host?.querySelectorAll<HTMLButtonElement>('.polo-card-row') ?? []);
}

describe('MessagesArea card rows after a later user message', () => {
  it('disables the rows of a card that is followed by a user message', () => {
    montarArea([respuestaConTarjeta(), preguntaDeUsuario(MARCA_PREGUNTA)]);
    expect(filas()).toHaveLength(2);
    expect(filas().every((fila) => fila.getAttribute('aria-disabled') === 'true')).toBe(true);
  });

  it('keeps the rows enabled when no user message follows the card', () => {
    montarArea([respuestaConTarjeta()]);
    expect(filas()).toHaveLength(2);
    expect(filas().some((fila) => fila.getAttribute('aria-disabled') === 'true')).toBe(false);
  });

  it('keeps the rows enabled when the only user message comes before the card', () => {
    montarArea([preguntaDeUsuario(5), respuestaConTarjeta()]);
    expect(filas()).toHaveLength(2);
    expect(filas().some((fila) => fila.getAttribute('aria-disabled') === 'true')).toBe(false);
  });
});
