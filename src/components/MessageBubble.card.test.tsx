import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MessageBubble } from './MessageBubble';
import { setLocale } from '../i18n';
import { clearCards, setCard } from '../lib/cardStore';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import type { CardDetail, CardList, Message } from '../types';

const MARCA_TIEMPO = 1700000000123;
const TEXTO_RESPUESTA = 'Texto que no debe verse con tarjeta';
const DETALLE: CardDetail = {
  type: 'detail',
  key: 'POL-412',
  title: 'Error de credenciales después de redirigir al dashboard',
  createdLabel: '8 de diciembre de 2026',
  state: { label: 'En progreso', rank: 2 },
  steps: [
    { label: 'Registrada', status: 'done' },
    { label: 'En progreso', status: 'current' },
    { label: 'Completado', status: 'pending' },
  ],
  assignment: 'Ana Martínez',
  estimate: null,
};
const TARJETA: CardList = {
  type: 'list',
  hasMore: false,
  items: [
    {
      key: 'POL-8',
      title: 'Ajustar el inventario de la bodega norte',
      state: { label: 'En progreso', rank: 2 },
      assignment: null,
      estimate: null,
    },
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
});

function respuestaDeIa(extra: Partial<Message> = {}): Message {
  return { role: 'ai', type: 'text', content: TEXTO_RESPUESTA, timestamp: MARCA_TIEMPO, ...extra };
}

function montar(message: Message, answered?: boolean): void {
  act(() => {
    raiz?.render(<MessageBubble message={message} answered={answered} />);
  });
}

function filas(): HTMLButtonElement[] {
  return Array.from(host?.querySelectorAll<HTMLButtonElement>('.polo-card-row') ?? []);
}

describe('MessageBubble with a card', () => {
  it('shows the card list instead of the text bubble when a card is stored for the timestamp', () => {
    setCard(MARCA_TIEMPO, TARJETA);
    montar(respuestaDeIa());
    expect(host?.querySelectorAll('.polo-card-list')).toHaveLength(1);
    expect(host?.textContent).not.toContain(TEXTO_RESPUESTA);
  });

  it('shows the text as before when no card is stored', () => {
    montar(respuestaDeIa());
    expect(host?.querySelectorAll('.polo-card-list')).toHaveLength(0);
    expect(host?.textContent).toContain(TEXTO_RESPUESTA);
  });

  it('shows the error notice even when a card is stored for the timestamp', () => {
    setCard(MARCA_TIEMPO, TARJETA);
    montar(respuestaDeIa({ content: 'Algo salió mal', isError: true }));
    expect(host?.querySelectorAll('.polo-card-list')).toHaveLength(0);
    expect(host?.textContent).toContain('Algo salió mal');
  });

  it('disables the rows when the message is answered', () => {
    setCard(MARCA_TIEMPO, TARJETA);
    montar(respuestaDeIa(), true);
    expect(filas()).toHaveLength(1);
    expect(filas().every((fila) => fila.getAttribute('aria-disabled') === 'true')).toBe(true);
  });

  it('keeps the rows enabled when the message is not answered', () => {
    setCard(MARCA_TIEMPO, TARJETA);
    montar(respuestaDeIa(), false);
    expect(filas()).toHaveLength(1);
    expect(filas().some((fila) => fila.getAttribute('aria-disabled') === 'true')).toBe(false);
  });
});

describe('MessageBubble with a detail card', () => {
  it('shows the detail instead of the text bubble when a detail is stored for the timestamp', () => {
    setCard(MARCA_TIEMPO, DETALLE);
    montar(respuestaDeIa());
    expect(host?.querySelectorAll('[role="group"].polo-card-detail')).toHaveLength(1);
    expect(host?.querySelectorAll('.polo-card-list')).toHaveLength(0);
    expect(host?.textContent).not.toContain(TEXTO_RESPUESTA);
  });

  it('shows the error notice even when a detail is stored for the timestamp', () => {
    setCard(MARCA_TIEMPO, DETALLE);
    montar(respuestaDeIa({ content: 'Algo salió mal', isError: true }));
    expect(host?.querySelectorAll('.polo-card-detail')).toHaveLength(0);
    expect(host?.textContent).toContain('Algo salió mal');
  });
});
