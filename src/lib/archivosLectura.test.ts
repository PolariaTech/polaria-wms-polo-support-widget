import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetFileCacheForTests, rememberLocalPreview, resolveFileUrl } from './archivosLectura';
import { __resetTokenManagerForTests, configureTokenFetcher } from './authToken';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from './backendConfig';

const LECTURA_URL = 'https://api.polaria.tech/archivos/lectura';
const CLAVE = 'media/u1/conv-1/x.mp4';
const URL_FIRMADA = 'https://bucket.s3.us-east-2.amazonaws.com/firmada';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-02T10:00:00-05:00'));
  __resetFileCacheForTests();
  setBackendConfig(
    resolveBackendConfig({ backend: 'polo', webhookUrl: 'https://api.polaria.tech/webhook/mateo-support' }, undefined),
  );
  configureTokenFetcher(async () => ({ token: 'jwt-a', expiresIn: 300 }));
});

afterEach(() => {
  vi.useRealTimers();
  resetBackendConfig();
  __resetTokenManagerForTests();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('resolveFileUrl: URL firmada y errores', () => {
  it('[W-ARC-07] pide la URL firmada, la reutiliza 239 s y vuelve a pedirla a los 241 s', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ url: URL_FIRMADA }));
    vi.stubGlobal('fetch', fetchMock);

    const primera = await resolveFileUrl(CLAVE);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(LECTURA_URL);
    expect(init.body).toBe('{"key":"media/u1/conv-1/x.mp4"}');
    expect(primera).toEqual({ estado: 'listo', url: URL_FIRMADA });

    vi.setSystemTime(Date.now() + 239_000);
    await expect(resolveFileUrl(CLAVE)).resolves.toEqual({ estado: 'listo', url: URL_FIRMADA });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.setSystemTime(Date.now() + 2_000);
    await resolveFileUrl(CLAVE);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('[W-ARC-08] 404 da vencido, 500, red caída, respuesta no JSON y URL insegura dan error y ninguna se cachea', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
      .mockRejectedValueOnce(new TypeError('sin red'))
      .mockResolvedValueOnce(new Response('no es json', { status: 200 }))
      .mockResolvedValueOnce(jsonResponse({ url: 'javascript:alert(1)' }))
      .mockResolvedValueOnce(jsonResponse({ url: URL_FIRMADA }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(resolveFileUrl(CLAVE)).resolves.toEqual({ estado: 'vencido' });
    await expect(resolveFileUrl(CLAVE)).resolves.toEqual({ estado: 'error' });
    await expect(resolveFileUrl(CLAVE)).resolves.toEqual({ estado: 'error' });
    await expect(resolveFileUrl(CLAVE)).resolves.toEqual({ estado: 'error' });
    await expect(resolveFileUrl(CLAVE)).resolves.toEqual({ estado: 'error' });
    await expect(resolveFileUrl(CLAVE)).resolves.toEqual({ estado: 'listo', url: URL_FIRMADA });
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });
});

describe('resolveFileUrl: caché compartida', () => {
  it('[W-ARC-09] dos llamadas simultáneas con la misma clave comparten una sola petición', async () => {
    vi.useRealTimers();
    let liberar: (respuesta: Response) => void = () => {};
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          liberar = resolve;
        }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const primera = resolveFileUrl(CLAVE);
    const segunda = resolveFileUrl(CLAVE);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    liberar(jsonResponse({ url: URL_FIRMADA }));

    await expect(Promise.all([primera, segunda])).resolves.toEqual([
      { estado: 'listo', url: URL_FIRMADA },
      { estado: 'listo', url: URL_FIRMADA },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('claves distintas hacen peticiones distintas', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ url: URL_FIRMADA }));
    vi.stubGlobal('fetch', fetchMock);

    await Promise.all([resolveFileUrl('media/u1/conv-1/a.mp4'), resolveFileUrl('media/u1/conv-1/b.mp4')]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('una vista previa local responde sin petición', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    rememberLocalPreview('media/u1/conv-1/y.mp4', 'blob:http://localhost/abc');

    await expect(resolveFileUrl('media/u1/conv-1/y.mp4')).resolves.toEqual({
      estado: 'listo',
      url: 'blob:http://localhost/abc',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
