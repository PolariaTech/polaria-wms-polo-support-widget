import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { postJsonToApi } from './apiPost';
import { sha256Hex } from './bodyHash';
import { __resetTokenManagerForTests, configureTokenFetcher } from './authToken';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from './backendConfig';

const FIRMA_URL = 'https://api.polaria.tech/files/sign-upload';
const BODY = { conversation_id: 'conv-1', content_type: 'video/mp4', size_bytes: 41943040 };

function firstHeaders(call: unknown[]): Record<string, string> {
  const init = call[1] as RequestInit;
  return init.headers as Record<string, string>;
}

beforeEach(() => {
  setBackendConfig(
    resolveBackendConfig({ backend: 'polo', messagesUrl: 'https://api.polaria.tech/webhook/mateo-support' }, undefined),
  );
});

afterEach(() => {
  resetBackendConfig();
  __resetTokenManagerForTests();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('postJsonToApi: cabecera y cuerpo', () => {
  it('[W-HASH-02] envía el cuerpo JSON exacto con Bearer y x-amz-content-sha256 del mismo cuerpo', async () => {
    configureTokenFetcher(async () => ({ token: 'jwt-a', expiresIn: 300 }));
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await postJsonToApi('/files/sign-upload', BODY);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const bodyText = JSON.stringify(BODY);
    expect(url).toBe(FIRMA_URL);
    expect(init.method).toBe('POST');
    expect(init.body).toBe(bodyText);
    expect(firstHeaders(fetchMock.mock.calls[0])).toEqual({
      'Content-Type': 'application/json',
      Authorization: 'Bearer jwt-a',
      'x-amz-content-sha256': await sha256Hex(bodyText),
    });
  });
});

describe('postJsonToApi: reintentos ante 401 y 403', () => {
  it('ante un 401 pide token nuevo y repite una vez con el mismo cuerpo y hash', async () => {
    configureTokenFetcher(
      vi
        .fn()
        .mockResolvedValueOnce({ token: 'jwt-a', expiresIn: 300 })
        .mockResolvedValueOnce({ token: 'jwt-b', expiresIn: 300 }),
    );
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await postJsonToApi('/files/sign-upload', BODY);

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const primera = fetchMock.mock.calls[0] as [string, RequestInit];
    const segunda = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(firstHeaders(fetchMock.mock.calls[1]).Authorization).toBe('Bearer jwt-b');
    expect(segunda[1].body).toBe(primera[1].body);
    expect(firstHeaders(fetchMock.mock.calls[1])['x-amz-content-sha256']).toBe(
      firstHeaders(fetchMock.mock.calls[0])['x-amz-content-sha256'],
    );
  });

  it('con 403 dos veces devuelve la segunda respuesta y no hace tercer intento', async () => {
    configureTokenFetcher(
      vi
        .fn()
        .mockResolvedValueOnce({ token: 'jwt-a', expiresIn: 300 })
        .mockResolvedValueOnce({ token: 'jwt-b', expiresIn: 300 }),
    );
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await postJsonToApi('/files/sign-upload', BODY);

    expect(res.status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('postJsonToApi: backend n8n', () => {
  it('con backend n8n rechaza con api-sin-backend-polo y no hace fetch', async () => {
    setBackendConfig(resolveBackendConfig({ backend: 'n8n' }, undefined));
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(postJsonToApi('/files/sign-upload', BODY)).rejects.toThrow('api-sin-backend-polo');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
