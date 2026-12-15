/**
 * sendReply.ts — Elige cómo se envía un mensaje: con streaming (SSE) cuando el
 * contexto de respuesta existe y el backend lo admite; si no, con `sendToN8n`.
 */
import type { ReplyHandlers } from '../hooks/useReplyInProgress';
import { isStreamingAvailable } from './isStreamingAvailable';
import { sendWithStreaming } from './streamedSend';
import type { N8nReply, OutgoingMessage } from './messagesApi';
import { sendToN8n } from './messagesApi';

export interface ReplyContext {
  handlers: (convId: string) => ReplyHandlers;
  clear: () => void;
  /** Espera a que el texto recibido esté mostrado por completo. */
  drain: () => Promise<void>;
}

export async function sendReply(message: OutgoingMessage, convId: string, context?: ReplyContext): Promise<N8nReply> {
  if (context !== undefined && isStreamingAvailable()) {
    const reply = await sendWithStreaming(message, context.handlers(convId));
    await context.drain();
    return reply;
  }
  return sendToN8n(message);
}
