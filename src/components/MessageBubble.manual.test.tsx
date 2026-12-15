import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MessageBubble } from './MessageBubble';
import { setLocale } from '../i18n';
import { clearCards, setCard } from '../lib/cardStore';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from '../lib/backendConfig';
import type { CardList, CardManual, Message } from '../types';

const MARCA_TIEMPO = 1700000000456;
const TEXTO_RESPUESTA = 'Para cambiar la cuenta, abre el menú del perfil.';
const MANUAL: CardManual = { type: 'manual', sources: ['Guía de empresa y cuenta'], feedback: true };
const LISTA: CardList = {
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

function montar(message: Message): void {
  act(() => {
    raiz?.render(<MessageBubble message={message} />);
  });
}

describe('MessageBubble with a manual card', () => {
  it('shows the reply text and the manual card under it, with the feedback question', () => {
    setCard(MARCA_TIEMPO, MANUAL);
    montar(respuestaDeIa());
    expect(host?.textContent).toContain(TEXTO_RESPUESTA);
    expect(host?.querySelectorAll('[role="group"].polo-card-manual')).toHaveLength(1);
    expect(host?.textContent).toContain('¿Te sirvió?');
  });

  it('shows no manual card for an error message', () => {
    setCard(MARCA_TIEMPO, MANUAL);
    montar(respuestaDeIa({ content: 'Algo salió mal', isError: true }));
    expect(host?.querySelectorAll('.polo-card-manual')).toHaveLength(0);
    expect(host?.textContent).toContain('Algo salió mal');
  });

  it('keeps replacing the text with a list card as before', () => {
    setCard(MARCA_TIEMPO, LISTA);
    montar(respuestaDeIa());
    expect(host?.querySelectorAll('.polo-card-list')).toHaveLength(1);
    expect(host?.querySelectorAll('.polo-card-manual')).toHaveLength(0);
    expect(host?.textContent).not.toContain(TEXTO_RESPUESTA);
  });
});
