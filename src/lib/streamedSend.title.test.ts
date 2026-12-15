import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTextMessage } from './messagesApi';
import { __resetTokenManagerForTests, configureTokenFetcher } from './authToken';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from './backendConfig';
import { sendWithStreaming, type StreamHandlers } from './streamedSend';
import type { CardList } from '../types';

const POLO_URL = 'https://api.polaria.tech/webhook/mateo-support';
const CLAIMS = { idUsuario: 'usr-1', idRol: 'operador_cuenta', rol: 'operador_cuenta' };
const TITLE = 'Solicitud POL-3';

const CARD: CardList = {
  type: 'list',
  items: [
    {
      key: 'SOL-101',
      title: 'Pallet dañado en recepción',
      state: { label: 'En proceso', rank: 2 },
      assignment: 'Lucía Ortiz',
      estimate: null,
    },
  ],
  hasMore: false,
};

function toBase64UrlJson(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function widgetJwt(payload: Record<string, unknown>): string {
  return `${toBase64UrlJson({ alg: 'HS256' })}.${toBase64UrlJson(payload)}.sig`;
}

function sseResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function frame(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

function crearManejadores(): StreamHandlers {
  return { onDelta: vi.fn<(text: string) => void>(), onWorking: vi.fn<() => void>() };
}

function enviar(handlers: StreamHandlers) {
  return sendWithStreaming(buildTextMessage('hola', 'conv_test', 'msg_test'), handlers);
}

beforeEach(() => {
  __resetTokenManagerForTests();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  setBackendConfig(resolveBackendConfig({ backend: 'polo', messagesUrl: POLO_URL }, undefined));
  configureTokenFetcher(async () => ({ token: widgetJwt(CLAIMS), expiresIn: 300 }));
});

afterEach(() => {
  resetBackendConfig();
  __resetTokenManagerForTests();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('sendWithStreaming: título de conversación en el evento done', () => {
  it('un done con conversationTitle lo devuelve junto al texto', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        sseResponse([frame('done', { response: 'Listo.', channel: 'web', conversationTitle: TITLE })]),
      ),
    );
    await expect(enviar(crearManejadores())).resolves.toEqual({
      text: 'Listo.',
      isError: false,
      conversationTitle: TITLE,
    });
  });

  it('un done con card y conversationTitle devuelve los dos', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        sseResponse([
          frame('done', { response: 'Listo.', channel: 'web', card: CARD, conversationTitle: TITLE }),
        ]),
      ),
    );
    await expect(enviar(crearManejadores())).resolves.toEqual({
      text: 'Listo.',
      isError: false,
      card: CARD,
      conversationTitle: TITLE,
    });
  });

  it('un done sin conversationTitle no trae la clave y la card sigue llegando', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        sseResponse([frame('done', { response: 'Listo.', channel: 'web', card: CARD })]),
      ),
    );
    const reply = await enviar(crearManejadores());
    expect(reply).toEqual({ text: 'Listo.', isError: false, card: CARD });
    expect(reply).not.toHaveProperty('conversationTitle');
  });

  it('una respuesta JSON sin stream también lleva conversationTitle', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ response: 'Listo.', channel: 'web', conversationTitle: TITLE })),
    );
    await expect(enviar(crearManejadores())).resolves.toEqual({
      text: 'Listo.',
      isError: false,
      conversationTitle: TITLE,
    });
  });
});
