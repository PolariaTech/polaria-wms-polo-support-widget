import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sendFeedback } from './sendFeedback';
import { __resetTokenManagerForTests, configureTokenFetcher } from './authToken';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from './backendConfig';

const URL_WEBHOOK = 'https://api.polaria.tech/webhook/mateo-support';
const URL_FEEDBACK = 'https://api.polaria.tech/feedback';
const JWT_FALSO = 'jwt-de-prueba';
const DESTINO = { conversationId: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', messageId: '0053d141-8a76-4ae5-9c12-01135a1b2c3d' };

function respuestaJson(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

beforeEach(() => {
  __resetTokenManagerForTests();
  configureTokenFetcher(async () => ({ token: JWT_FALSO, expiresIn: 300 }));
  setBackendConfig(resolveBackendConfig({ backend: 'polo', messagesUrl: URL_WEBHOOK }, undefined));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  __resetTokenManagerForTests();
  resetBackendConfig();
});

describe('sendFeedback', () => {
  it('posts the value to the origin of the webhook url with the exact body and the auth headers', async () => {
    const fetchFalso = vi.fn().mockResolvedValue(respuestaJson({ ok: true }, 200));
    vi.stubGlobal('fetch', fetchFalso);

    await sendFeedback(DESTINO, 'up');

    expect(fetchFalso).toHaveBeenCalledTimes(1);
    const [urlLlamada, opciones] = fetchFalso.mock.calls[0] as [string, RequestInit];
    expect(urlLlamada).toBe(URL_FEEDBACK);
    expect(opciones.method).toBe('POST');
    expect(JSON.parse(String(opciones.body))).toEqual({
      conversation_id: DESTINO.conversationId,
      message_id: DESTINO.messageId,
      value: 'up',
    });
    const cabeceras = opciones.headers as Record<string, string>;
    expect(cabeceras.Authorization).toBe(`Bearer ${JWT_FALSO}`);
    expect(cabeceras['x-amz-content-sha256']).toMatch(/^[0-9a-f]{64}$/);
  });

  it('does not call fetch when the backend is n8n', async () => {
    setBackendConfig(resolveBackendConfig({ backend: 'n8n', messagesUrl: URL_WEBHOOK }, undefined));
    const fetchFalso = vi.fn();
    vi.stubGlobal('fetch', fetchFalso);

    await sendFeedback(DESTINO, 'down');

    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it('resolves without throwing and without logging when the network fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const avisos = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await expect(sendFeedback(DESTINO, 'down')).resolves.toBeUndefined();
    expect(avisos).not.toHaveBeenCalled();
  });

  it('resolves without throwing when the server answers 500', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respuestaJson({ error: 'fallo' }, 500)));

    await expect(sendFeedback(DESTINO, 'up')).resolves.toBeUndefined();
  });

  it('resolves without throwing and does not call fetch when no token can be obtained', async () => {
    configureTokenFetcher(async () => {
      throw new Error('sin sesión de prueba');
    });
    const fetchFalso = vi.fn();
    vi.stubGlobal('fetch', fetchFalso);

    await expect(sendFeedback(DESTINO, 'up')).resolves.toBeUndefined();
    expect(fetchFalso).not.toHaveBeenCalled();
  });
});
