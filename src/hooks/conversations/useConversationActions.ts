import { useCallback } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { Conversation } from '../../types';
import {
  deleteConversation as deleteConversationFromList,
  type ConversationRepository,
} from '../../lib/storage';

export interface ConversationActionsArgs {
  remote: boolean;
  repo: ConversationRepository;
  conversations: Conversation[];
  setConversations: Dispatch<SetStateAction<Conversation[]>>;
  currentConversationIdRef: MutableRefObject<string | null>;
  setCurrentConversationIdSynced: (conversationId: string | null) => void;
  resolveRemoteId: (convId: string) => Promise<string>;
}

export interface ConversationActionsResult {
  startNewConversation: () => void;
  loadConversation: (conversationId: string) => void;
  deleteConversation: (conversationId: string) => void;
  clearAllConversations: () => void;
}

/** Acciones de lista: nueva, cargar, borrar y vaciar conversaciones. */
export function useConversationActions(args: ConversationActionsArgs): ConversationActionsResult {
  const {
    remote,
    repo,
    conversations,
    setConversations,
    currentConversationIdRef,
    setCurrentConversationIdSynced,
    resolveRemoteId,
  } = args;

  const startNewConversation = useCallback(() => {
    setCurrentConversationIdSynced(null);
  }, [setCurrentConversationIdSynced]);

  const loadConversation = useCallback(
    (conversationId: string) => {
      setCurrentConversationIdSynced(conversationId);
      if (!remote) return;
      void (async () => {
        try {
          const detail = await repo.getDetail(conversationId);
          setConversations((prev) =>
            prev.map((conversation) =>
              conversation.id === conversationId
                ? {
                    ...detail,
                    // Si el remoto aún no tiene título, conservar el local derivado.
                    title: detail.title ?? conversation.title,
                    messages:
                      detail.messages.length > 0 ? detail.messages : conversation.messages,
                  }
                : conversation,
            ),
          );
        } catch (err) {
          console.warn('No se pudo cargar detalle remoto:', err);
        }
      })();
    },
    [remote, repo, setConversations, setCurrentConversationIdSynced],
  );

  const deleteConversation = useCallback(
    (conversationId: string) => {
      setConversations((prev) => deleteConversationFromList(prev, conversationId));
      if (currentConversationIdRef.current === conversationId) {
        setCurrentConversationIdSynced(null);
      }
      if (remote) {
        void resolveRemoteId(conversationId)
          .then((remoteId) => repo.delete(remoteId))
          .catch((err) => console.warn('delete remoto falló:', err));
      }
    },
    [
      remote,
      repo,
      resolveRemoteId,
      setConversations,
      currentConversationIdRef,
      setCurrentConversationIdSynced,
    ],
  );

  const clearAllConversations = useCallback(() => {
    const conversationIds = conversations.map((conversation) => conversation.id);
    setConversations([]);
    setCurrentConversationIdSynced(null);
    if (remote) {
      for (const conversationId of conversationIds) {
        void resolveRemoteId(conversationId)
          .then((remoteId) => repo.delete(remoteId))
          .catch(() => {});
      }
    }
  }, [conversations, remote, repo, resolveRemoteId, setConversations, setCurrentConversationIdSynced]);

  return { startNewConversation, loadConversation, deleteConversation, clearAllConversations };
}
