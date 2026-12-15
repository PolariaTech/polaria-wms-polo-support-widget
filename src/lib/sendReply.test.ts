import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendReply, type ReplyContext } from './sendReply';
import { sendWithStreaming } from './streamedSend';
import { sendToN8n, type N8nReply, type OutgoingMessage } from './messagesApi';
import {
  resetBackendConfig,
  resolveBackendConfig,
  setBackendConfig,
  setStreamingPreference,
} from './backendConfig';
import type { ReplyHandlers } from '../hooks/useReplyInProgress';

vi.mock('./streamedSend', () => ({ sendWithStreaming: vi.fn() }));
vi.mock('./messagesApi', () => ({ sendToN8n: vi.fn() }));

const POLO_URL = 'https://api.polaria.tech/messages';
const MENSAJE: OutgoingMessage = {
  message_text: 'hola',
  message_type: 'text',
  conversation_id: 'conv-1',
  message_id: 'msg-1',
};
const RESPUESTA: N8nReply = { text: 'Hola desde Polo', isError: false };

const manejadoresFalsos: ReplyHandlers = { onDelta: vi.fn(), onWorking: vi.fn() };

function contextoFalso(): { contexto: ReplyContext; handlers: ReturnType<typeof vi.fn>; clear: ReturnType<typeof vi.fn>; drain: ReturnType<typeof vi.fn> } {
  const handlers = vi.fn(() => manejadoresFalsos);
  const clear = vi.fn();
  const drain = vi.fn(() => Promise.resolve());
  return { contexto: { handlers, clear, drain }, handlers, clear, drain };
}

function usarPolo(): void {
  setBackendConfig(resolveBackendConfig({ backend: 'polo', messagesUrl: POLO_URL }, undefined));
}

function usarN8n(): void {
  setBackendConfig(resolveBackendConfig({ backend: 'n8n' }, undefined));
}

afterEach(() => {
  resetBackendConfig();
  vi.resetAllMocks();
});

describe('sendReply con streaming disponible', () => {
  it('llama a sendWithStreaming con los handlers del convId y devuelve su resultado', async () => {
    usarPolo();
    const { contexto, handlers } = contextoFalso();
    vi.mocked(sendWithStreaming).mockResolvedValue(RESPUESTA);

    const resultado = await sendReply(MENSAJE, 'conv-1', contexto);

    expect(sendWithStreaming).toHaveBeenCalledTimes(1);
    expect(sendWithStreaming).toHaveBeenCalledWith(MENSAJE, manejadoresFalsos);
    expect(handlers).toHaveBeenCalledWith('conv-1');
    expect(sendToN8n).not.toHaveBeenCalled();
    expect(resultado).toBe(RESPUESTA);
  });

  it('espera el drain antes de devolver la respuesta con streaming', async () => {
    usarPolo();
    const { contexto, drain } = contextoFalso();
    let liberarDrain: () => void = () => undefined;
    drain.mockImplementation(() => new Promise<void>((resolver) => {
      liberarDrain = resolver;
    }));
    vi.mocked(sendWithStreaming).mockResolvedValue(RESPUESTA);
    let respuestaDevuelta: N8nReply | null = null;

    const promesa = sendReply(MENSAJE, 'conv-1', contexto).then((respuesta) => {
      respuestaDevuelta = respuesta;
    });
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(drain).toHaveBeenCalledTimes(1);
    expect(respuestaDevuelta).toBeNull();

    liberarDrain();
    await promesa;
    expect(respuestaDevuelta).toBe(RESPUESTA);
  });
});

describe('sendReply sin streaming', () => {
  it('CONTROL con backend n8n y contexto, usa sendToN8n', async () => {
    usarN8n();
    const { contexto } = contextoFalso();
    vi.mocked(sendToN8n).mockResolvedValue(RESPUESTA);

    const resultado = await sendReply(MENSAJE, 'conv-1', contexto);

    expect(sendToN8n).toHaveBeenCalledWith(MENSAJE);
    expect(sendWithStreaming).not.toHaveBeenCalled();
    expect(resultado).toBe(RESPUESTA);
  });

  it('CONTROL con backend n8n y contexto, no llama a drain', async () => {
    usarN8n();
    const { contexto, drain } = contextoFalso();
    vi.mocked(sendToN8n).mockResolvedValue(RESPUESTA);

    await sendReply(MENSAJE, 'conv-1', contexto);

    expect(drain).not.toHaveBeenCalled();
  });

  it('CONTROL con backend polo pero preferencia de streaming desactivada, usa sendToN8n', async () => {
    usarPolo();
    setStreamingPreference(false);
    const { contexto } = contextoFalso();
    vi.mocked(sendToN8n).mockResolvedValue(RESPUESTA);

    await sendReply(MENSAJE, 'conv-1', contexto);

    expect(sendToN8n).toHaveBeenCalledWith(MENSAJE);
    expect(sendWithStreaming).not.toHaveBeenCalled();
  });

  it('backend polo con streaming disponible pero sin contexto, usa sendToN8n', async () => {
    usarPolo();
    vi.mocked(sendToN8n).mockResolvedValue(RESPUESTA);

    await sendReply(MENSAJE, 'conv-1');

    expect(sendToN8n).toHaveBeenCalledWith(MENSAJE);
    expect(sendWithStreaming).not.toHaveBeenCalled();
  });
});
