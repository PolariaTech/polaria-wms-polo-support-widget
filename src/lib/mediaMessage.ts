/**
 * mediaMessage.ts — Cuerpo de video e imagen para el backend `polo`.
 *
 * A diferencia de `buildImageMessage` (n8n), no manda `image_url` ni
 * `message_url`: el archivo viaja por su `media_key` en S3, y el pie, si lo hay,
 * va en `message_text` y en `media_caption`.
 */
import type { OutgoingMessage } from './messagesApi';

export interface MediaMessageArgs {
  tipo: 'image' | 'video';
  key: string;
  conversationId: string;
  messageId: string;
  caption?: string;
}

export function buildMediaMessage(args: MediaMessageArgs): OutgoingMessage {
  const pie = args.caption?.trim();
  return {
    message_text: pie ?? '',
    message_type: args.tipo,
    conversation_id: args.conversationId,
    message_id: args.messageId,
    media_key: args.key,
    ...(pie ? { media_caption: pie } : {}),
  };
}
