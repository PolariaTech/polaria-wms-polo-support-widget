import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTextMessage, sendToN8n } from './messagesApi';
import { __resetTokenManagerForTests, configureTokenFetcher } from './authToken';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from './backendConfig';
import { sha256Hex } from './bodyHash';
import { buildMediaMessage } from './mediaMessage';

function jsonResponse(body: unknown, init: { status?: number } = {}): Response {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

function toBase64UrlJson(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function widgetJwt(payload: Record<string, unknown>): string {
  return `${toBase64UrlJson({ alg: 'HS256' })}.${toBase64UrlJson(payload)}.sig`;
}

const POLO_URL = 'https://api.polaria.tech/webhook/mateo-support';

function montarPolo(): void {
  setBackendConfig(
    resolveBackendConfig({ backend: 'polo', messagesUrl: POLO_URL }, undefined),
  );
}

function registrarLimpiezaDeBackend(): void {
  afterEach(() => {
    resetBackendConfig();
  });
}

beforeEach(() => {
  __resetTokenManagerForTests();
});

afterEach(() => {
  vi.restoreAllMocks();
  __resetTokenManagerForTests();
});

describe('[W-HASH-02] sendToN8n con backend polo: cabecera y hash', () => {
  registrarLimpiezaDeBackend();

  it('[W-HASH-02] envía x-amz-content-sha256 igual al hash del cuerpo exacto, con Bearer y Content-Type', async () => {
    montarPolo();
    const jwt = widgetJwt({ idUsuario: 'usr-1', idRol: 'operador_cuenta', rol: 'operador_cuenta' });
    configureTokenFetcher(async () => ({ token: jwt, expiresIn: 300 }));
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ output: 'hola' }));
    vi.stubGlobal('fetch', fetchMock);

    await sendToN8n(buildTextMessage('hola', 'conv_test', 'msg_test'));

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers['x-amz-content-sha256']).toBe(await sha256Hex(init.body as string));
    expect(headers.Authorization).toBe(`Bearer ${jwt}`);
    expect(headers['Content-Type']).toBe('application/json');
  });
});

describe('sendToN8n con backend polo: reintentos', () => {
  registrarLimpiezaDeBackend();

  it('[W-HASH-04] tras un 401 reintenta y cada petición lleva el hash de su propio cuerpo', async () => {
    montarPolo();
    const tokens = ['jwt-a', 'jwt-b'];
    configureTokenFetcher(async () => ({ token: tokens.shift() ?? 'jwt-b', expiresIn: 300 }));
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ message: 'expired' }, { status: 401 }))
      .mockResolvedValueOnce(jsonResponse({ output: 'hola' }));
    vi.stubGlobal('fetch', fetchMock);

    await sendToN8n(buildTextMessage('hola', 'conv_test', 'msg_test'));

    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const call of fetchMock.mock.calls) {
      const [, init] = call as [string, RequestInit];
      const headers = init.headers as Record<string, string>;
      expect(headers['x-amz-content-sha256']).toBe(await sha256Hex(init.body as string));
    }
    const primera = fetchMock.mock.calls[0] as [string, RequestInit];
    const segunda = fetchMock.mock.calls[1] as [string, RequestInit];
    expect((primera[1].headers as Record<string, string>).Authorization).toBe('Bearer jwt-a');
    expect((segunda[1].headers as Record<string, string>).Authorization).toBe('Bearer jwt-b');
  });
});

describe('sendToN8n con backend polo: media', () => {
  registrarLimpiezaDeBackend();

  it('[W-MSG-07] envía message_type video y media_key en el cuerpo', async () => {
    montarPolo();
    configureTokenFetcher(async () => ({ token: 'jwt-a', expiresIn: 300 }));
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ output: 'ok' }));
    vi.stubGlobal('fetch', fetchMock);

    await sendToN8n(
      buildMediaMessage({
        tipo: 'video',
        key: 'media/u1/c1/x.mp4',
        conversationId: 'c1',
        messageId: 'm9',
      }),
    );

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const cuerpo = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(cuerpo.message_type).toBe('video');
    expect(cuerpo.media_key).toBe('media/u1/c1/x.mp4');
  });
});

describe('[W-HASH-05] CONTROL sendToN8n con backend n8n', () => {
  afterEach(() => {
    resetBackendConfig();
  });

  it('[W-HASH-05] no envía x-amz-content-sha256', async () => {
    configureTokenFetcher(async () => ({ token: 'jwt-a', expiresIn: 300 }));
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ output: 'hola' }));
    vi.stubGlobal('fetch', fetchMock);

    await sendToN8n(buildTextMessage('hola', 'conv_test', 'msg_test'));

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.headers as Record<string, string>).not.toHaveProperty('x-amz-content-sha256');
  });
});
