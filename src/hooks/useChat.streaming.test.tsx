import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useChat, type UseChatResult } from './useChat';
import { esperarEnvioConFotogramas } from './esperarEnvioConFotogramas';
import { uploadMediaFile } from '../lib/archivos';
import { uploadToCloudinary } from '../lib/cloudinary';
import { __resetTokenManagerForTests, configureTokenFetcher } from '../lib/authToken';
import { resetBackendConfig, resolveBackendConfig, setBackendConfig, setStreamingPreference } from '../lib/backendConfig';
import { t } from '../i18n';
import type { SelectedImage, SelectedMedia } from '../types';

vi.mock('../lib/archivos', () => ({ uploadMediaFile: vi.fn() }));
vi.mock('../lib/cloudinary', () => ({ uploadToCloudinary: vi.fn() }));

const POLO_URL = 'https://api.polaria.tech/messages';
const CONV_LOCAL = 'conv_local';
const REMOTE_CONV_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const REMOTE_MESSAGE_ID = '0053d141-8a76-4ae5-9c12-01135a1b2c3d';
const KEY = 'media/u1/c1/6a3d0c3e-1f1e-4d3b-8f0a-0f6a5d9b7e02.mp4';
const IMAGE: SelectedImage = { data: 'data:image/png;base64,AAAA', name: 'evidencia.png', type: 'image/png' };
const VIDEO: SelectedMedia = {
  file: new File([new Uint8Array(12)], 'clip.mp4', { type: 'video/mp4' }),
  tipo: 'video', contentType: 'video/mp4', name: 'clip.mp4', previewUrl: 'blob:http://localhost/preview-1',
};

interface FlujoControlado { response: Response; push(texto: string): void; close(): void }

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;
let fotogramas = new Map<number, FrameRequestCallback>();

function base64UrlJson(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function widgetJwt(payload: Record<string, unknown>): string {
  return `${base64UrlJson({ alg: 'HS256' })}.${base64UrlJson(payload)}.sig`;
}

function controllableSseResponse(): FlujoControlado {
  const codificador = new TextEncoder();
  let controlador: ReadableStreamDefaultController<Uint8Array> | null = null;
  const cuerpo = new ReadableStream<Uint8Array>({ start: (nuevo) => { controlador = nuevo; } });
  return {
    response: new Response(cuerpo, { headers: { 'content-type': 'text/event-stream' } }),
    push: (texto: string) => controlador?.enqueue(codificador.encode(texto)),
    close: () => controlador?.close(),
  };
}

function responderConFlujo(): { flujo: FlujoControlado; fetchFalso: ReturnType<typeof vi.fn> } {
  const flujo = controllableSseResponse();
  const fetchFalso = vi.fn(async () => flujo.response);
  vi.stubGlobal('fetch', fetchFalso);
  return { flujo, fetchFalso };
}

function sseEvent(nombre: string, datos: unknown): string {
  return `event: ${nombre}\ndata: ${JSON.stringify(datos)}\n\n`;
}

function jsonResponse(cuerpo: unknown): Response {
  return new Response(JSON.stringify(cuerpo), { headers: { 'content-type': 'application/json' } });
}

function instalarFotogramas(): void {
  fotogramas = new Map();
  let siguiente = 1;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    fotogramas.set(siguiente, callback);
    siguiente += 1;
    return siguiente - 1;
  });
  vi.stubGlobal('cancelAnimationFrame', (identificador: number) => fotogramas.delete(identificador));
}

function flushFrame(): void {
  const primero = fotogramas.entries().next().value;
  if (!primero) return;
  fotogramas.delete(primero[0]);
  act(() => primero[1](0));
}

function cabecerasDeLaPeticion(fetchFalso: ReturnType<typeof vi.fn>): Record<string, string> {
  const [, init] = fetchFalso.mock.calls[0] as [string, RequestInit];
  return init.headers as Record<string, string>;
}

function respuestasDeLaIa(addMessage: ReturnType<typeof vi.fn>): unknown[][] {
  return addMessage.mock.calls.filter((llamada) => llamada[1] === 'ai');
}

async function esperarPeticion(fetchFalso: ReturnType<typeof vi.fn>): Promise<void> {
  await vi.waitFor(() => expect(fetchFalso).toHaveBeenCalledTimes(1));
}

async function entregar(flujo: FlujoControlado, evento: string): Promise<void> {
  await act(async () => {
    flujo.push(evento);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

async function cerrarYEsperar(flujo: FlujoControlado, envio: Promise<void>): Promise<void> {
  await act(async () => {
    flujo.close();
    await esperarEnvioConFotogramas(fotogramas, envio);
  });
}

function usarPolo(): void { setBackendConfig(resolveBackendConfig({ backend: 'polo', webhookUrl: POLO_URL }, undefined)); }

function montarChat(persistUserMessageForN8n = vi.fn(async () => REMOTE_MESSAGE_ID)) {
  const addMessage = vi.fn();
  let api: UseChatResult | null = null;

  function Probe() {
    api = useChat({
      ensureConversation: vi.fn(() => CONV_LOCAL),
      resolveConversationIdForN8n: vi.fn(async () => REMOTE_CONV_ID),
      persistUserMessageForN8n,
      addMessage,
      replaceMessage: vi.fn(), setConversationTitle: vi.fn(),
    });
    return null;
  }

  act(() => {
    raiz!.render(<Probe />);
  });
  return { api: () => api!, addMessage };
}

function iniciarEnvio(chat: ReturnType<typeof montarChat>, texto: string): Promise<void> {
  let envio!: Promise<void>;
  act(() => {
    envio = chat.api().sendMessage(texto);
  });
  return envio;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(uploadToCloudinary).mockResolvedValue('https://cdn.example.com/img.png');
  vi.mocked(uploadMediaFile).mockResolvedValue(KEY);
  vi.stubGlobal('navigator', { onLine: true });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  instalarFotogramas();
  const jwt = widgetJwt({ idUsuario: 'usr-1', idRol: 'operador_cuenta', rol: 'operador_cuenta' });
  configureTokenFetcher(async () => ({ token: jwt, expiresIn: 300 }));
  host = document.body.appendChild(document.createElement('div'));
  raiz = createRoot(host);
});

afterEach(() => {
  act(() => raiz?.unmount());
  host?.remove();
  raiz = host = null;
  resetBackendConfig();
  __resetTokenManagerForTests();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('useChat con streaming: texto y backend polo', () => {
  it('[flujo feliz] muestra el texto parcial en replyInProgress y agrega la respuesta final una sola vez', async () => {
    usarPolo();
    const { flujo, fetchFalso } = responderConFlujo();
    const chat = montarChat();
    const envio = iniciarEnvio(chat, 'hola');
    await esperarPeticion(fetchFalso);

    await entregar(flujo, sseEvent('delta', { texto: 'Ho' }));
    flushFrame();
    expect(chat.api().replyInProgress).toEqual({ convId: CONV_LOCAL, text: 'Ho' });
    await entregar(flujo, sseEvent('delta', { texto: 'la' }));
    flushFrame();
    expect(chat.api().replyInProgress).toEqual({ convId: CONV_LOCAL, text: 'Hola' });
    await entregar(flujo, sseEvent('done', { response: 'Hola', channel: 'web' }));
    await cerrarYEsperar(flujo, envio);

    const respuestasIa = respuestasDeLaIa(chat.addMessage);
    expect(respuestasIa).toHaveLength(1);
    expect(respuestasIa.map((llamada) => llamada[3])).toEqual(['Hola']);
    expect(respuestasIa[0]?.[6]).toBe(false);
    expect(chat.api().replyInProgress).toBeNull();
  });

  it('[isWorking] working activa isWorking y el primer delta lo desactiva', async () => {
    usarPolo();
    const { flujo, fetchFalso } = responderConFlujo();
    const chat = montarChat();
    const envio = iniciarEnvio(chat, 'hola');
    await esperarPeticion(fetchFalso);

    await entregar(flujo, sseEvent('working', {}));
    expect(chat.api().isWorking).toBe(true);
    await entregar(flujo, sseEvent('delta', { texto: 'Ho' }));
    expect(chat.api().isWorking).toBe(false);
    await entregar(flujo, sseEvent('done', { response: 'Hola', channel: 'web' }));
    await cerrarYEsperar(flujo, envio);
  });

  it('[corte] un stream cortado sin done agrega el mensaje de interrupción con isError', async () => {
    usarPolo();
    const { flujo, fetchFalso } = responderConFlujo();
    const chat = montarChat();
    const envio = iniciarEnvio(chat, 'hola');
    await esperarPeticion(fetchFalso);

    await entregar(flujo, sseEvent('delta', { texto: 'Ho' }));
    await cerrarYEsperar(flujo, envio);

    const respuestasIa = respuestasDeLaIa(chat.addMessage);
    expect(respuestasIa).toHaveLength(1);
    expect(respuestasIa[0]?.[3]).toBe(t('replyInterrupted'));
    expect(respuestasIa[0]?.[6]).toBe(true);
    expect(chat.api().replyInProgress).toBeNull();
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });
});

describe('useChat sin streaming', () => {
  it('[streaming apagado] pide JSON sin Accept de SSE y agrega la respuesta una vez', async () => {
    usarPolo();
    setStreamingPreference(false);
    const fetchFalso = vi.fn(async () => jsonResponse({ response: 'Hola', channel: 'web' }));
    vi.stubGlobal('fetch', fetchFalso);
    const chat = montarChat();

    await act(async () => chat.api().sendMessage('hola'));

    expect(fetchFalso).toHaveBeenCalledTimes(1);
    expect(cabecerasDeLaPeticion(fetchFalso).Accept).not.toBe('text/event-stream');
    expect(respuestasDeLaIa(chat.addMessage).map((llamada) => llamada[3])).toEqual(['Hola']);
    expect(chat.api().replyInProgress).toBeNull();
  });

  it('[CONTROL n8n] con backend n8n la respuesta se agrega una vez y replyInProgress nunca se llena', async () => {
    setBackendConfig(resolveBackendConfig({ backend: 'n8n' }, undefined));
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ output: 'Hola' })));
    const chat = montarChat();

    await act(async () => chat.api().sendMessage('hola'));

    expect(chat.api().replyInProgress).toBeNull();
    expect(respuestasDeLaIa(chat.addMessage).map((llamada) => llamada[3])).toEqual(['Hola']);
  });
});

describe('useChat con streaming: imagen y media', () => {
  it('[imagen] la petición lleva Accept text/event-stream y la respuesta final se agrega una vez', async () => {
    usarPolo();
    const { flujo, fetchFalso } = responderConFlujo();
    const chat = montarChat();
    act(() => chat.api().setSelectedImage(IMAGE));
    const envio = iniciarEnvio(chat, 'hola');
    await esperarPeticion(fetchFalso);

    expect(cabecerasDeLaPeticion(fetchFalso).Accept).toBe('text/event-stream');
    await entregar(flujo, sseEvent('done', { response: 'Veo la imagen', channel: 'web' }));
    await cerrarYEsperar(flujo, envio);
    expect(respuestasDeLaIa(chat.addMessage)).toHaveLength(1);
  });

  it('[media] el video con backend polo pide SSE y la respuesta final se agrega una vez', async () => {
    usarPolo();
    const { flujo, fetchFalso } = responderConFlujo();
    const chat = montarChat();
    act(() => chat.api().setSelectedMedia(VIDEO));
    const envio = iniciarEnvio(chat, '');
    await esperarPeticion(fetchFalso);

    expect(cabecerasDeLaPeticion(fetchFalso).Accept).toBe('text/event-stream');
    await entregar(flujo, sseEvent('done', { response: 'Veo el video', channel: 'web' }));
    await cerrarYEsperar(flujo, envio);
    expect(respuestasDeLaIa(chat.addMessage)).toHaveLength(1);
  });
});

describe('useChat con streaming: error previo al envío', () => {
  it('si persistir el mensaje falla, muestra el error de conexión y replyInProgress queda null', async () => {
    usarPolo();
    vi.stubGlobal('fetch', vi.fn());
    const persistenciaFallida = vi.fn(async (): Promise<string> => {
      throw new Error('persistencia no disponible');
    });
    const chat = montarChat(persistenciaFallida);

    await act(async () => chat.api().sendMessage('hola'));

    const respuestasIa = respuestasDeLaIa(chat.addMessage);
    expect(respuestasIa).toHaveLength(1);
    expect(respuestasIa[0]?.[3]).toBe(t('webhookConnectionError'));
    expect(respuestasIa[0]?.[6]).toBe(true);
    expect(chat.api().replyInProgress).toBeNull();
  });
});
