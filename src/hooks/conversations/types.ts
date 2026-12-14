import type { Conversation, Message, MessageRole, MessageType } from '../../types';

export interface UseConversationsResult {
  conversations: Conversation[];
  currentConversationId: string | null;
  visibleMessages: Message[];
  ensureConversation: () => string;
  /** Id vivo de una conversación: el `conv_*` local pasa a su UUID remoto tras el create (embed). */
  resolveLiveConvId: (convId: string) => string;
  /**
   * Id estable para n8n / Simple Memory.
   * En embed remoto: UUID de `mateo_support.widget_conversacion.id_conversacion`
   * (espera el create si aún va `conv_*`). En local: el id de la conversación.
   */
  resolveConversationIdForN8n: (convId: string) => Promise<string>;
  /**
   * Persiste el mensaje de usuario y devuelve `message_id` para n8n (POL-291).
   * En embed = `widget_mensaje.id_mensaje` de la API; en local = id generado.
   */
  persistUserMessageForN8n: (convId: string, message: Message) => Promise<string>;
  addMessage: (
    convId: string,
    role: MessageRole,
    type: MessageType,
    content: string,
    timestamp?: number,
    titleOverride?: string,
    isError?: boolean,
    /** Si false, solo actualiza UI local (el caller persistirá antes de n8n). Default true. */
    syncRemote?: boolean,
  ) => void;
  replaceMessage: (
    convId: string,
    type: MessageType,
    timestamp: number,
    newContent: string,
    newType?: MessageType,
    syncRemote?: boolean,
  ) => void;
  /** Título de la conversación (POL-514): local y, con historial remoto, en el servidor. */
  setConversationTitle: (convId: string, title: string) => void;
  startNewConversation: () => void;
  loadConversation: (conversationId: string) => void;
  deleteConversation: (conversationId: string) => void;
  clearAllConversations: () => void;
}
