import type { Conversation } from '../../types';

/** El API Nest exige UUID en `/:id/mensajes`; los ids locales `conv_*` provocan 400. */
const REMOTE_CONVERSATION_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isRemoteConversationId(conversationId: string): boolean {
  return REMOTE_CONVERSATION_ID_RE.test(conversationId);
}

/**
 * Sustituye por la conversación del servidor las conversaciones que cumplen `isReplaced`,
 * conservando los mensajes y el título local (o el del servidor si no hay título local).
 */
export function adoptServerConversation(
  conversations: Conversation[],
  isReplaced: (conversationId: string) => boolean,
  serverConversation: Conversation,
): Conversation[] {
  return conversations.map((conversation) =>
    isReplaced(conversation.id)
      ? {
          ...serverConversation,
          messages: conversation.messages,
          // No pisar un título ya derivado del primer mensaje local.
          title: conversation.title ?? serverConversation.title,
        }
      : conversation,
  );
}
