import type { Conversation } from '../types';

/**
 * Devuelve la lista con el `title` nuevo en la conversación pedida. Si el id no
 * existe, devuelve la misma lista (misma referencia).
 */
export function applyConversationTitle(
  conversations: Conversation[],
  conversationId: string,
  title: string,
): Conversation[] {
  if (!conversations.some((conversation) => conversation.id === conversationId)) return conversations;
  return conversations.map((conversation) =>
    conversation.id === conversationId ? { ...conversation, title } : conversation,
  );
}
