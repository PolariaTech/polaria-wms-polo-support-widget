import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requestSignature, uploadMediaFile, uploadToStorage, type UploadSignature } from './archivos';
import { FakeXhr } from '../test/fakeXhr';
import { __resetTokenManagerForTests, configureTokenFetcher } from './authToken';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from './backendConfig';

const FIRMA_URL = 'https://api.polaria.tech/files/sign-upload';
const KEY = 'media/u1/conv-1/0b9f5a32-8c1e-4a4e-9a38-5b5d2a6f1c01.mp4';
const S3_URL = 'https://bucket.s3.us-east-2.amazonaws.com/';
const FIRMA_OK = { key: KEY, url: S3_URL, fields: { key: 'k', Policy: 'p' }, expires_in: 300 };
const FIRMA_CUATRO_CAMPOS: UploadSignature = {
  key: KEY,
  url: S3_URL,
  fields: { key: KEY, 'Content-Type': 'video/mp4', tagging: '<Tagging/>', Policy: 'p' },
  expiresIn: 300,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function clip(): File {
  return new File([new Uint8Array(16)], 'clip.mp4', { type: 'video/mp4' });
}

async function errorDe(promesa: Promise<unknown>): Promise<Error> {
  try {
    await promesa;
  } catch (error) {
    return error as Error;
  }
  throw new Error('se esperaba un rechazo');
}

beforeEach(() => {
  FakeXhr.instances = [];
  vi.stubGlobal('XMLHttpRequest', FakeXhr);
  setBackendConfig(
    resolveBackendConfig({ backend: 'polo', messagesUrl: 'https://api.polaria.tech/webhook/mateo-support' }, undefined),
  );
  configureTokenFetcher(async () => ({ token: 'jwt-a', expiresIn: 300 }));
});

afterEach(() => {
  resetBackendConfig();
  __resetTokenManagerForTests();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('requestSignature: firma y errores', () => {
  it('[W-ARC-01] pide la firma con Bearer y el cuerpo exacto y devuelve la firma validada', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(FIRMA_OK));
    vi.stubGlobal('fetch', fetchMock);

    const firma = await requestSignature({ conversationId: 'conv-1', contentType: 'video/mp4', sizeBytes: 41943040 });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(FIRMA_URL);
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer jwt-a');
    expect(init.body).toBe('{"conversation_id":"conv-1","content_type":"video/mp4","size_bytes":41943040}');
    expect(firma).toEqual({ key: KEY, url: S3_URL, fields: { key: 'k', Policy: 'p' }, expiresIn: 300 });
  });

  it('[W-ARC-04] con 401 y luego 200 pide otro token y devuelve la firma', async () => {
    configureTokenFetcher(
      vi
        .fn()
        .mockResolvedValueOnce({ token: 'jwt-a', expiresIn: 300 })
        .mockResolvedValueOnce({ token: 'jwt-b', expiresIn: 300 }),
    );
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(jsonResponse(FIRMA_OK));
    vi.stubGlobal('fetch', fetchMock);

    const firma = await requestSignature({ conversationId: 'conv-1', contentType: 'video/mp4', sizeBytes: 1 });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(firma.key).toBe(KEY);
  });

  it('[W-ARC-05] con 400 rechaza con upload-failed sin incluir el texto del servidor', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ error: 'Solicitud inválida.' }, 400)));

    await expect(
      requestSignature({ conversationId: 'conv-1', contentType: 'video/mp4', sizeBytes: 1 }),
    ).rejects.toThrow(/^upload-failed$/);
  });
});

describe('requestSignature: rechazos de la firma', () => {
  it('[W-ARC-10] con backend n8n rechaza con upload-failed y no hace fetch', async () => {
    setBackendConfig(resolveBackendConfig({ backend: 'n8n' }, undefined));
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      requestSignature({ conversationId: 'conv-1', contentType: 'video/mp4', sizeBytes: 1 }),
    ).rejects.toThrow(/^upload-failed$/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('[W-ARC-10] rechaza una URL insegura o un campo que no es texto', async () => {
    const conUrlInsegura = { ...FIRMA_OK, url: 'javascript:alert(1)' };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse(conUrlInsegura)));
    await expect(
      requestSignature({ conversationId: 'conv-1', contentType: 'video/mp4', sizeBytes: 1 }),
    ).rejects.toThrow(/^upload-failed$/);

    const conCampoNumerico = { ...FIRMA_OK, fields: { key: 'k', Policy: 7 } };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(jsonResponse(conCampoNumerico)));
    await expect(
      requestSignature({ conversationId: 'conv-1', contentType: 'video/mp4', sizeBytes: 1 }),
    ).rejects.toThrow(/^upload-failed$/);
  });
});

describe('uploadToStorage: subida y progreso', () => {
  it('[W-ARC-02] envía los campos en el orden de la firma, el archivo al final y sin cabeceras', async () => {
    const promesa = uploadToStorage({ signature: FIRMA_CUATRO_CAMPOS, file: clip() });
    const xhr = FakeXhr.instances[0];
    expect(xhr?.method).toBe('POST');
    expect(xhr?.url).toBe(S3_URL);
    expect([...(xhr?.body?.keys() ?? [])]).toEqual([...Object.keys(FIRMA_CUATRO_CAMPOS.fields), 'file']);
    expect(xhr?.headers).toEqual({});
    xhr?.finish(204);
    await expect(promesa).resolves.toBeUndefined();
  });

  it('uploadMediaFile devuelve la clave cuando S3 responde 204', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(FIRMA_OK)));
    const promesa = uploadMediaFile({ file: clip(), contentType: 'video/mp4', conversationId: 'conv-1' });
    await vi.waitFor(() => expect(FakeXhr.instances).toHaveLength(1));
    FakeXhr.instances[0]?.finish(204);
    await expect(promesa).resolves.toBe(KEY);
  });

  it('[W-ARC-03] informa el avance solo con progreso calculable', async () => {
    const onProgress = vi.fn();
    const promesa = uploadToStorage({ signature: FIRMA_CUATRO_CAMPOS, file: clip(), onProgress });
    const xhr = FakeXhr.instances[0];
    xhr?.emitProgress(25, 100);
    xhr?.emitProgress(100, 100);
    xhr?.emitProgress(50, 100, false);
    expect(onProgress.mock.calls).toEqual([[0.25], [1]]);
    xhr?.finish(204);
    await promesa;
  });
});

describe('uploadToStorage: cancelación', () => {
  it('[W-ARC-03] al abortar durante la subida llama xhr.abort() y rechaza con AbortError', async () => {
    const controlador = new AbortController();
    const promesa = uploadToStorage({ signature: FIRMA_CUATRO_CAMPOS, file: clip(), signal: controlador.signal });
    controlador.abort();
    const xhr = FakeXhr.instances[0];
    expect(xhr?.abortado).toBe(true);
    expect((await errorDe(promesa)).name).toBe('AbortError');
  });

  it('[W-ARC-03] con signal ya abortado rechaza con AbortError sin crear ninguna XHR', async () => {
    const controlador = new AbortController();
    controlador.abort();
    const promesa = uploadToStorage({ signature: FIRMA_CUATRO_CAMPOS, file: clip(), signal: controlador.signal });
    expect(FakeXhr.instances).toHaveLength(0);
    expect((await errorDe(promesa)).name).toBe('AbortError');
  });

  it('[W-ARC-03] uploadMediaFile con signal ya abortado rechaza sin hacer fetch ni XHR', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const controlador = new AbortController();
    controlador.abort();
    const error = await errorDe(
      uploadMediaFile({ file: clip(), contentType: 'video/mp4', conversationId: 'conv-1', signal: controlador.signal }),
    );
    expect(error.name).toBe('AbortError');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(FakeXhr.instances).toHaveLength(0);
  });
});

describe('uploadToStorage: errores y cabeceras', () => {
  it('[W-ARC-06] S3 con 403 o un error de red rechaza con upload-failed', async () => {
    const primera = uploadToStorage({ signature: FIRMA_CUATRO_CAMPOS, file: clip() });
    FakeXhr.instances[0]?.finish(403);
    await expect(primera).rejects.toThrow(/^upload-failed$/);

    const segunda = uploadToStorage({ signature: FIRMA_CUATRO_CAMPOS, file: clip() });
    FakeXhr.instances[1]?.onerror?.();
    await expect(segunda).rejects.toThrow(/^upload-failed$/);
  });

  it('[W-HASH-03] la subida no lleva Authorization ni x-amz-content-sha256', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(FIRMA_OK)));
    const promesa = uploadMediaFile({ file: clip(), contentType: 'video/mp4', conversationId: 'conv-1' });
    await vi.waitFor(() => expect(FakeXhr.instances).toHaveLength(1));
    const xhr = FakeXhr.instances[0];
    expect(xhr?.headers.Authorization).toBeUndefined();
    expect(xhr?.headers['x-amz-content-sha256']).toBeUndefined();
    xhr?.finish(204);
    await promesa;
  });
});
