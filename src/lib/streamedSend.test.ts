import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import es from '../i18n/es';
import en from '../i18n/en';
import { t } from '../i18n';
import { buildTextMessage, sendToN8n } from './webhook';
import { __resetTokenManagerForTests, configureTokenFetcher } from './authToken';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig } from './backendConfig';
import { sha256Hex } from './bodyHash';
import { STREAM_INACTIVITY_MS, sendWithStreaming, type StreamHandlers } from './streamedSend';

const POLO_URL = 'https://api.polaria.tech/webhook/mateo-support';
const CLAIMS = { idUsuario: 'usr-1', idRol: 'operador_cuenta', rol: 'operador_cuenta' };
const TEXTO_RESPUESTA_INTERRUMPIDA =
  'No pude terminar de atender tu mensaje. Si estabas confirmando un reporte, pídeme «mis solicitudes» antes de repetirlo: puede que ya haya quedado registrado.';

function toBase64UrlJson(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function widgetJwt(payload: Record<string, unknown>): string {
  return `${toBase64UrlJson({ alg: 'HS256' })}.${toBase64UrlJson(payload)}.sig`;
}

function jsonResponse(body: unknown, init: { status?: number } = {}): Response {
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { 'content-type': 'application/json' },
  });
}

function sseResponse(chunks: string[], init: { status?: number } = {}): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(body, {
    status: init.status ?? 200,
    headers: { 'content-type': 'text/event-stream' },
  });
}

function frame(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

function silentBodyStream(onFirstRead: () => void): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    pull() {
      onFirstRead();
    },
  });
}

function crearManejadores() {
  return { onDelta: vi.fn<(text: string) => void>(), onWorking: vi.fn<() => void>() };
}

function prepararPolo(): void {
  beforeEach(() => {
    __resetTokenManagerForTests();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    setBackendConfig(resolveBackendConfig({ backend: 'polo', webhookUrl: POLO_URL }, undefined));
    configureTokenFetcher(async () => ({ token: widgetJwt(CLAIMS), expiresIn: 300 }));
  });

  afterEach(() => {
    resetBackendConfig();
    __resetTokenManagerForTests();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
}

function enviar(handlers: StreamHandlers) {
  return sendWithStreaming(buildTextMessage('hola', 'conv_test', 'msg_test'), handlers);
}

describe('streamedSend: textos de la respuesta interrumpida', () => {
  it('replyInterrupted tiene el mismo texto en español y en inglés', () => {
    expect(es.replyInterrupted).toBe(TEXTO_RESPUESTA_INTERRUMPIDA);
    expect(en.replyInterrupted).toBe(TEXTO_RESPUESTA_INTERRUMPIDA);
  });
});

describe('sendWithStreaming: eventos del stream', () => {
  prepararPolo();

  it('llama onDelta con el texto acumulado y resuelve con el done', async () => {
    const handlers = crearManejadores();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        sseResponse([
          frame('delta', { texto: 'Ho' }),
          frame('delta', { texto: 'la' }),
          frame('done', { response: 'Hola', channel: 'web' }),
        ]),
      ),
    );
    await expect(enviar(handlers)).resolves.toEqual({ text: 'Hola', isError: false });
    expect(handlers.onDelta.mock.calls).toEqual([['Ho'], ['Hola']]);
  });

  it('llama onWorking una vez con el evento working', async () => {
    const handlers = crearManejadores();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        sseResponse([frame('working', {}), frame('done', { response: 'Listo', channel: 'web' })]),
      ),
    );
    await enviar(handlers);
    expect(handlers.onWorking).toHaveBeenCalledTimes(1);
  });

  it('lleva Accept de event-stream, Bearer, hash del cuerpo exacto y una señal sin abortar', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(sseResponse([frame('done', { response: 'ok', channel: 'web' })]));
    vi.stubGlobal('fetch', fetchMock);
    await enviar(crearManejadores());
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(url).toBe(POLO_URL);
    expect(init.method).toBe('POST');
    expect(headers.Accept).toBe('text/event-stream');
    expect(headers.Authorization).toBe(`Bearer ${widgetJwt(CLAIMS)}`);
    expect(headers['x-amz-content-sha256']).toBe(await sha256Hex(init.body as string));
    expect(init.signal).toBeDefined();
    expect((init.signal as AbortSignal).aborted).toBe(false);
  });

  it('un evento error devuelve su texto sin marcarlo como fallo', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        sseResponse([frame('error', { codigo: 'FALLO_INTERNO', texto: 'Tuve un problema técnico.' })]),
      ),
    );
    await expect(enviar(crearManejadores())).resolves.toEqual({
      text: 'Tuve un problema técnico.',
      isError: false,
    });
  });

  it('eventos tras done se ignoran', async () => {
    const handlers = crearManejadores();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        sseResponse([frame('done', { response: 'A' }), frame('delta', { texto: 'B' })]),
      ),
    );
    await expect(enviar(handlers)).resolves.toEqual({ text: 'A', isError: false });
    expect(handlers.onDelta).not.toHaveBeenCalled();
  });
});

describe('sendWithStreaming: forma inválida del evento final', () => {
  prepararPolo();

  it('un done sin response string devuelve webhookUnexpectedReply', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(sseResponse([frame('done', {})])));
    await expect(enviar(crearManejadores())).resolves.toEqual({
      text: t('webhookUnexpectedReply'),
      isError: true,
    });
  });
});

describe('sendWithStreaming: autenticación', () => {
  prepararPolo();

  it('tras un 401 refresca el token una vez y reintenta con el stream', async () => {
    const fetcher = vi.fn(async () => ({ token: widgetJwt(CLAIMS), expiresIn: 300 }));
    configureTokenFetcher(fetcher);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ message: 'expired' }, { status: 401 }))
      .mockResolvedValueOnce(sseResponse([frame('done', { response: 'Hola', channel: 'web' })]));
    vi.stubGlobal('fetch', fetchMock);
    await expect(enviar(crearManejadores())).resolves.toEqual({ text: 'Hola', isError: false });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('dos 401 seguidos devuelven webhookAuthError sin más reintentos', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({}, { status: 401 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(enviar(crearManejadores())).resolves.toEqual({
      text: t('webhookAuthError'),
      isError: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('si el obtenedor de token falla devuelve webhookAuthError y no llama a fetch', async () => {
    configureTokenFetcher(async () => {
      throw new Error('sin sesión');
    });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(enviar(crearManejadores())).resolves.toEqual({
      text: t('webhookAuthError'),
      isError: true,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('sendWithStreaming: respuestas que no son stream', () => {
  prepararPolo();

  it('un JSON duplicate da el mismo resultado que sendToN8n', async () => {
    const duplicateBody = { response: '', channel: 'web', duplicate: true };
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(duplicateBody)));
    const fromStream = await enviar(crearManejadores());
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(duplicateBody)));
    const fromJson = await sendToN8n(buildTextMessage('hola', 'conv_test', 'msg_test'));
    expect(fromStream).toEqual(fromJson);
  });

  it('HTTP 500 devuelve webhookConnectionError y llama a fetch una vez', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({}, { status: 500 }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(enviar(crearManejadores())).resolves.toEqual({
      text: t('webhookConnectionError'),
      isError: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('sendWithStreaming: cortes y fallos de red', () => {
  prepararPolo();

  it('un corte tras un delta devuelve replyInterrupted y no reintenta', async () => {
    const handlers = crearManejadores();
    const fetchMock = vi.fn().mockResolvedValue(sseResponse([frame('delta', { texto: 'Ho' })]));
    vi.stubGlobal('fetch', fetchMock);
    await expect(enviar(handlers)).resolves.toEqual({
      text: t('replyInterrupted'),
      isError: true,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(handlers.onDelta).toHaveBeenCalledTimes(1);
  });

  it('un cuerpo vacío sin eventos devuelve webhookConnectionError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(sseResponse([])));
    await expect(enviar(crearManejadores())).resolves.toEqual({
      text: t('webhookConnectionError'),
      isError: true,
    });
  });

  it('sin eventos durante la ventana de inactividad devuelve webhookConnectionError y aborta', async () => {
    vi.useFakeTimers();
    let primeraLectura: () => void = () => {};
    const lecturaIniciada = new Promise<void>((resolve) => {
      primeraLectura = resolve;
    });
    const fetchMock = vi.fn(
      async () =>
        new Response(silentBodyStream(primeraLectura), {
          status: 200,
          headers: { 'content-type': 'text/event-stream' },
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const resultado = enviar(crearManejadores());
    await lecturaIniciada;
    await vi.advanceTimersByTimeAsync(STREAM_INACTIVITY_MS);
    await expect(resultado).resolves.toEqual({ text: t('webhookConnectionError'), isError: true });
    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect((init.signal as AbortSignal).aborted).toBe(true);
  });

  it('un fallo de red antes de la respuesta devuelve webhookConnectionError', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('network down')));
    await expect(enviar(crearManejadores())).resolves.toEqual({
      text: t('webhookConnectionError'),
      isError: true,
    });
  });
});
