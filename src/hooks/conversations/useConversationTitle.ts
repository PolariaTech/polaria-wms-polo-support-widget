import { useCallback } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { Conversation } from '../../types';
import type { ConversationRepository } from '../../lib/storage';
import { applyConversationTitle, revertConversationTitle } from '../../lib/conversationTitle';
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

async function guardarTituloRemoto(
  repo: ConversationRepository,
  resolveRemoteId: (convId: string) => Promise<string>,
  convId: string,
  title: string,
): Promise<void> {
  const remoteId = await resolveRemoteId(convId);
  if (isRemoteConversationId(remoteId)) await repo.rename?.(remoteId, title);
}

/**
 * Título de una conversación (POL-514): cambia el estado local y, con historial remoto,
 * lo guarda en el servidor. Si el guardado falla, reintenta una vez de inmediato. Si el
 * segundo intento también falla, restaura el título anterior (solo si la conversación
 * todavía tiene el título que se intentó guardar) y avisa una sola vez en consola.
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
      const previousTitle =
        conversationsRef.current.find((conversation) => conversation.id === liveId)?.title ?? null;
      setConversations((prev) => applyConversationTitle(prev, liveId, title));
      if (!remote || previousTitle === title) return;
      const guardar = () => guardarTituloRemoto(repo, resolveRemoteId, convId, title);
      void guardar()
        .catch(() => guardar())
        .catch((err: unknown) => {
          const liveIdAhora = resolveLiveConvId(convId);
          setConversations((prev) =>
            revertConversationTitle(prev, liveIdAhora, title, previousTitle),
          );
          console.warn('No se pudo guardar el título remoto:', err);
        });
    },
    [remote, repo, conversationsRef, setConversations, resolveLiveConvId, resolveRemoteId],
  );

  return { setConversationTitle };
}
