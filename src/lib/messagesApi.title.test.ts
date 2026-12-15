import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTextMessage, sendToN8n } from './messagesApi';
import { __resetTokenManagerForTests, configureTokenFetcher } from './authToken';
import type { CardList } from '../types';

const TITLE = 'Solicitud POL-3';

const CARD: CardList = {
  type: 'list',
  items: [
    {
      key: 'SOL-202',
      title: 'Etiqueta ilegible',
      state: { label: 'Nueva', rank: 1 },
      assignment: null,
      estimate: '2 días',
    },
  ],
  hasMore: false,
};

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  __resetTokenManagerForTests();
  configureTokenFetcher(async () => ({ token: 'dummy-jwt-valid', expiresIn: 300 }));
});

afterEach(() => {
  vi.restoreAllMocks();
  __resetTokenManagerForTests();
});

describe('sendToN8n: título de conversación en la respuesta JSON', () => {
  it('conserva conversationTitle junto al texto de response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ response: 'hola', channel: 'web', conversationTitle: TITLE })),
    );
    const reply = await sendToN8n(buildTextMessage('hola', 'conv_test', 'msg_test'));
    expect(reply).toEqual({ text: 'hola', isError: false, conversationTitle: TITLE });
  });

  it('conserva a la vez la card y el título de la conversación', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({ response: 'hola', channel: 'web', card: CARD, conversationTitle: TITLE }),
      ),
    );
    const reply = await sendToN8n(buildTextMessage('hola', 'conv_test', 'msg_test'));
    expect(reply).toEqual({ text: 'hola', isError: false, card: CARD, conversationTitle: TITLE });
  });

  it('sin conversationTitle no agrega la clave y la card sigue llegando', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ response: 'hola', channel: 'web', card: CARD })),
    );
    const reply = await sendToN8n(buildTextMessage('hola', 'conv_test', 'msg_test'));
    expect(reply).toEqual({ text: 'hola', isError: false, card: CARD });
    expect(reply).not.toHaveProperty('conversationTitle');
  });
});
