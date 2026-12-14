import { useCallback } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { Conversation } from '../../types';
import type { ConversationRepository } from '../../lib/storage';
import { applyConversationTitle } from '../../lib/conversationTitle';
import { isRemoteConversationId } from './remoteIds';

interface ConversationTitleArgs {
  remote: boolean;
  repo: ConversationRepository;
  conversationsRef: MutableRefObject<Conversation[]>;
  setConversations: Dispatch<SetStateAction<Conversation[]>>;
  resolveLiveConvId: (convId: string) => string;
  resolveRemoteId: (convId: string) => Promise<string>;
}

interface ConversationTitleResult {
  setConversationTitle: (convId: string, title: string) => void;
}

/**
 * Título de una conversación (POL-514): cambia el estado local y, con historial remoto,
 * lo guarda en el servidor. Un fallo al guardar solo avisa en consola.
 */
export function useConversationTitle(args: ConversationTitleArgs): ConversationTitleResult {
  const {
    remote,
    repo,
    conversationsRef,
    setConversations,
    resolveLiveConvId,
    resolveRemoteId,
  } = args;

  const setConversationTitle = useCallback(
    (convId: string, title: string) => {
      const liveId = resolveLiveConvId(convId);
      const currentTitle = conversationsRef.current.find(
        (conversation) => conversation.id === liveId,
      )?.title;
      setConversations((prev) => applyConversationTitle(prev, liveId, title));
      if (!remote || currentTitle === title) return;
      void resolveRemoteId(convId)
        .then((remoteId) =>
          isRemoteConversationId(remoteId) ? repo.rename?.(remoteId, title) : undefined,
        )
        .catch((err: unknown) => console.warn('No se pudo guardar el título remoto:', err));
    },
    [remote, repo, conversationsRef, setConversations, resolveLiveConvId, resolveRemoteId],
  );

  return { setConversationTitle };
}
