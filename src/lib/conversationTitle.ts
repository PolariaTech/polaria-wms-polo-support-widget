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

/**
 * Devuelve la lista con el título anterior restaurado tras un guardado fallido (POL-514).
 * Solo restaura si la conversación todavía tiene el título fallido; si ya cambió, o si no
 * hay nada que restaurar, devuelve la misma lista (misma referencia).
 */
export function revertConversationTitle(
  conversations: Conversation[],
  conversationId: string,
  failedTitle: string,
  previousTitle: Conversation['title'],
): Conversation[] {
  const conversation = conversations.find((item) => item.id === conversationId);
  if (!conversation || conversation.title !== failedTitle || failedTitle === previousTitle) {
    return conversations;
  }
  return conversations.map((item) =>
    item.id === conversationId ? { ...item, title: previousTitle } : item,
  );
}
