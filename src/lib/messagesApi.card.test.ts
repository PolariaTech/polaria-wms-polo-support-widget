import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTextMessage, sendToN8n } from './messagesApi';
import { __resetTokenManagerForTests, configureTokenFetcher } from './authToken';
import type { CardList } from '../types';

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
  hasMore: true,
  states: [{ label: 'Nueva', rank: 1 }],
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

describe('sendToN8n: tarjeta opcional en la respuesta JSON', () => {
  it('conserva la card válida junto al texto de response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ response: 'hola', channel: 'web', card: CARD })),
    );
    const reply = await sendToN8n(buildTextMessage('hola', 'conv_test', 'msg_test'));
    expect(reply).toEqual({ text: 'hola', isError: false, card: CARD });
  });

  it('no agrega la clave card cuando la respuesta no la trae', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ response: 'hola', channel: 'web' })));
    const reply = await sendToN8n(buildTextMessage('hola', 'conv_test', 'msg_test'));
    expect(reply).toEqual({ text: 'hola', isError: false });
    expect(reply).not.toHaveProperty('card');
  });
});
