/**
 * sendFeedback.ts — Envía el pulgar de una tarjeta de manual a la API de Polo (spec 015, T027).
 *
 * Es «dispara y olvida»: no hay reintentos y ningún error llega a la interfaz. Solo
 * actúa con el backend polo; con n8n no hace nada.
 */
import { esPolo, getBackendConfig } from './backendConfig';
import { getValidToken } from './authToken';
import { sha256Hex } from './bodyHash';
import { fetchWithTimeout } from './http';
import type { CardManual } from '../types';

export type FeedbackValue = 'up' | 'down';

/** Envía el pulgar al endpoint `/feedback` del mismo origen que la ruta de mensajes. Nunca lanza. */
export async function sendFeedback(
  target: NonNullable<CardManual['target']>,
  value: FeedbackValue,
): Promise<void> {
  if (!esPolo()) return;
  try {
    const token = await getValidToken();
    const body = JSON.stringify({ conversation_id: target.conversationId, message_id: target.messageId, value });
    const url = new URL('/feedback', getBackendConfig().messagesUrl).href;
    await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'x-amz-content-sha256': await sha256Hex(body),
      },
      body,
    });
  } catch {
    // Sin consola ni reintentos: el pulgar es opcional y el chat sigue igual.
  }
}
