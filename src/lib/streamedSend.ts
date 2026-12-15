/**
 * streamedSend.ts — Envío de un mensaje a la API de Polo pidiendo respuesta en
 * streaming (SSE). Mismo contrato de autenticación que `sendToN8n`; la
 * diferencia es que los fragmentos llegan mientras Polo escribe.
 *
 * Nunca reintenta un stream ya iniciado: el único reintento es el de 401/403,
 * y solo antes de empezar a leer.
 */
import { getBackendConfig } from './backendConfig';
import { forceRefresh, getValidToken } from './authToken';
import { sha256Hex } from './bodyHash';
import { extractReplyText, withSpeakerClaims, type N8nReply, type OutgoingMessage } from './messagesApi';
import { withCard, withConversationTitle } from './parseCard';
import { INACTIVITY_ERROR_MESSAGE, readSse, type SseEvent } from './sseReader';
import { t } from '../i18n';

export const STREAM_INACTIVITY_MS = 60000;

export interface StreamHandlers {
  onDelta: (accumulatedText: string) => void;
  onWorking: () => void;
}

interface StreamState {
  receivedAnyEvent: boolean;
  accumulated: string;
  finalReply: N8nReply | null;
}

type PostOutcome = { kind: 'response'; response: Response } | { kind: 'reply'; reply: N8nReply };

function authErrorReply(): N8nReply {
  return { text: t('sessionVerificationError'), isError: true };
}

function connectionErrorReply(): N8nReply {
  return { text: t('connectionError'), isError: true };
}

function unexpectedReply(): N8nReply {
  return { text: t('unexpectedReplyFormat'), isError: true };
}

function interruptedReply(): N8nReply {
  return { text: t('replyInterrupted'), isError: true };
}

function isAuthRejection(status: number): boolean {
  return status === 401 || status === 403;
}

function isInactivityError(error: unknown): boolean {
  return error instanceof Error && error.message === INACTIVITY_ERROR_MESSAGE;
}

async function postStream(message: OutgoingMessage, token: string, signal: AbortSignal): Promise<Response> {
  const body = JSON.stringify(withSpeakerClaims(message, token));
  return fetch(getBackendConfig().messagesUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      Authorization: `Bearer ${token}`,
      'x-amz-content-sha256': await sha256Hex(body),
    },
    body,
    signal,
  });
}

/** Envía; si la API rechaza el token, refresca una sola vez y reenvía. */
async function postWithAuthRetry(
  message: OutgoingMessage,
  token: string,
  signal: AbortSignal,
): Promise<PostOutcome> {
  const first = await postStream(message, token, signal);
  if (!isAuthRejection(first.status)) return { kind: 'response', response: first };
  let refreshed: string;
  try {
    refreshed = await forceRefresh();
  } catch {
    return { kind: 'reply', reply: authErrorReply() };
  }
  const second = await postStream(message, refreshed, signal);
  if (isAuthRejection(second.status)) return { kind: 'reply', reply: authErrorReply() };
  return { kind: 'response', response: second };
}

async function readJsonReply(res: Response): Promise<N8nReply> {
  const raw = await res.text();
  try {
    const parsed = JSON.parse(raw) as unknown;
    return withConversationTitle(withCard(extractReplyText(parsed), parsed), parsed);
  } catch {
    return { text: raw, isError: false };
  }
}

function fieldOf(data: unknown, key: string): unknown {
  if (typeof data !== 'object' || data === null) return undefined;
  return (data as Record<string, unknown>)[key];
}

/** Para `done` y `error`: el campo indicado debe ser un string; si no, respuesta inesperada. */
function replyFromField(data: unknown, key: string): N8nReply {
  const value = fieldOf(data, key);
  return typeof value === 'string' ? { text: value, isError: false } : unexpectedReply();
}

function applyDelta(data: unknown, state: StreamState, handlers: StreamHandlers): void {
  const fragment = fieldOf(data, 'texto');
  if (typeof fragment !== 'string') return;
  state.accumulated += fragment;
  handlers.onDelta(state.accumulated);
}

function applySseEvent(sseEvent: SseEvent, state: StreamState, handlers: StreamHandlers): void {
  state.receivedAnyEvent = true;
  if (state.finalReply) return;
  switch (sseEvent.event) {
    case 'delta':
      applyDelta(sseEvent.data, state, handlers);
      break;
    case 'working':
      handlers.onWorking();
      break;
    case 'done':
      state.finalReply = withConversationTitle(
        withCard(replyFromField(sseEvent.data, 'response'), sseEvent.data),
        sseEvent.data,
      );
      break;
    case 'error':
      state.finalReply = replyFromField(sseEvent.data, 'texto');
      break;
    default:
      break;
  }
}

/** Lee el cuerpo SSE. Nunca lanza: traduce cada salida a una respuesta. */
async function readEventStream(
  body: ReadableStream<Uint8Array>,
  handlers: StreamHandlers,
  controller: AbortController,
): Promise<N8nReply> {
  const state: StreamState = { receivedAnyEvent: false, accumulated: '', finalReply: null };
  let failure: unknown = null;
  try {
    await readSse(body, (sseEvent) => applySseEvent(sseEvent, state, handlers), {
      inactivityMs: STREAM_INACTIVITY_MS,
      signal: controller.signal,
    });
  } catch (error) {
    failure = error;
  }
  if (isInactivityError(failure)) controller.abort();
  if (state.finalReply) return state.finalReply;
  if (isInactivityError(failure)) return connectionErrorReply();
  return state.receivedAnyEvent ? interruptedReply() : connectionErrorReply();
}

async function readReply(
  res: Response,
  handlers: StreamHandlers,
  controller: AbortController,
): Promise<N8nReply> {
  if (!res.ok) {
    console.warn(`[Polo] la API respondió HTTP ${res.status}`);
    return connectionErrorReply();
  }
  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('text/event-stream')) return readJsonReply(res);
  if (!res.body) return connectionErrorReply();
  return readEventStream(res.body, handlers, controller);
}

/**
 * Envía el mensaje con streaming. `handlers.onDelta` recibe el texto acumulado
 * en cada fragmento; el resultado es la respuesta final o un error legible.
 */
export async function sendWithStreaming(
  message: OutgoingMessage,
  handlers: StreamHandlers,
): Promise<N8nReply> {
  let token: string;
  try {
    token = await getValidToken();
  } catch {
    return authErrorReply();
  }
  const controller = new AbortController();
  try {
    const outcome = await postWithAuthRetry(message, token, controller.signal);
    if (outcome.kind === 'reply') return outcome.reply;
    return await readReply(outcome.response, handlers, controller);
  } catch (error) {
    console.warn('[Polo] fallo de red hacia la API:', error);
    return connectionErrorReply();
  }
}
