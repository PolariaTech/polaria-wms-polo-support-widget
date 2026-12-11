import { useCallback, useRef } from 'react';
import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import type { Conversation, Message } from '../../types';
import type { ConversationRepository } from '../../lib/storage';
import { shouldSyncRemote } from '../../lib/messageMedia';
import { adoptServerConversation, isRemoteConversationId } from './remoteIds';

const MESSAGE_SYNC_DEBOUNCE_MS = 400;

export interface RemoteSyncArgs {
  remote: boolean;
  repo: ConversationRepository;
  setConversations: Dispatch<SetStateAction<Conversation[]>>;
  currentConversationIdRef: MutableRefObject<string | null>;
  setCurrentConversationIdSynced: (conversationId: string | null) => void;
}

export interface RemoteSyncResult {
  pendingCreatesRef: MutableRefObject<Map<string, Promise<string>>>;
  pendingMessagesRef: MutableRefObject<Map<string, Message[]>>;
  resolveLiveConvId: (convId: string) => string;
  rememberIdAlias: (localId: string, remoteId: string) => void;
  resolveRemoteId: (convId: string) => Promise<string>;
  scheduleFlush: (convId: string) => void;
  enqueueRemoteMessage: (convId: string, message: Message) => void;
}

/** Cola y debounce de la sincronización remota de mensajes (embed). */
export function useRemoteSync(args: RemoteSyncArgs): RemoteSyncResult {
  const {
    remote,
    repo,
    setConversations,
    currentConversationIdRef,
    setCurrentConversationIdSynced,
  } = args;

  /** temp local id → Promise del id remoto definitivo */
  const pendingCreatesRef = useRef(new Map<string, Promise<string>>());
  /** local `conv_*` → UUID remoto tras create exitoso (useChat captura el id local) */
  const idAliasRef = useRef(new Map<string, string>());
  /** cola de sync remota por conversación */
  const pendingMessagesRef = useRef(new Map<string, Message[]>());
  const flushTimersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  const resolveLiveConvId = useCallback((convId: string): string => {
    return idAliasRef.current.get(convId) ?? convId;
  }, []);

  const rememberIdAlias = useCallback((localId: string, remoteId: string) => {
    if (localId === remoteId) return;
    idAliasRef.current.set(localId, remoteId);
  }, []);

  const resolveRemoteId = useCallback(async (convId: string): Promise<string> => {
    return idAliasRef.current.get(convId) || pendingCreatesRef.current.get(convId) || convId;
  }, []);

  const requeueMessages = (localConvId: string, queue: Message[]) => {
    const prev = pendingMessagesRef.current.get(localConvId) ?? [];
    pendingMessagesRef.current.set(localConvId, [...queue, ...prev]);
  };

  const retryCreateRemoteConversation = async (localConvId: string, queue: Message[]) => {
    try {
      const serverConv = await repo.create(null);
      rememberIdAlias(localConvId, serverConv.id);
      setConversations((prev) =>
        adoptServerConversation(
          prev,
          (conversationId) => conversationId === localConvId,
          serverConv,
        ),
      );
      if (currentConversationIdRef.current === localConvId) {
        setCurrentConversationIdSynced(serverConv.id);
      }
      pendingMessagesRef.current.set(serverConv.id, [
        ...queue,
        ...(pendingMessagesRef.current.get(serverConv.id) ?? []),
      ]);
      scheduleFlushRef.current(serverConv.id);
    } catch (err) {
      console.warn('create conversación remota (retry) falló:', err);
      requeueMessages(localConvId, queue);
    }
  };

  const sendQueuedMessages = async (remoteId: string, queue: Message[]) => {
    for (const message of queue) {
      // No persistir Data URLs enormes en el backend
      if (!shouldSyncRemote(message)) continue;
      await repo.appendMessage(remoteId, message);
    }
  };

  const flushMessages = async (localConvId: string) => {
    if (!remote) return;
    const queue = pendingMessagesRef.current.get(localConvId);
    if (!queue?.length) return;
    pendingMessagesRef.current.set(localConvId, []);

    try {
      let remoteId: string;
      try {
        remoteId = await resolveRemoteId(localConvId);
      } catch {
        // Create en vuelo falló: conservar cola; el próximo addMessage reprograma flush.
        requeueMessages(localConvId, queue);
        return;
      }

      if (!isRemoteConversationId(remoteId)) {
        // Create falló antes o el id es cache local: reintentar create una vez.
        await retryCreateRemoteConversation(localConvId, queue);
        return;
      }

      await sendQueuedMessages(remoteId, queue);
    } catch (err) {
      console.warn('Sync remota de mensajes falló:', err);
      requeueMessages(localConvId, queue);
    }
  };

  const flushMessagesRef = useRef<(localConvId: string) => Promise<void>>(
    async () => undefined,
  );
  const scheduleFlushRef = useRef<(convId: string) => void>(() => undefined);

  flushMessagesRef.current = flushMessages;

  scheduleFlushRef.current = (convId: string) => {
    if (!remote) return;
    const existing = flushTimersRef.current.get(convId);
    if (existing) clearTimeout(existing);
    flushTimersRef.current.set(
      convId,
      setTimeout(() => {
        flushTimersRef.current.delete(convId);
        flushMessagesRef.current(convId).catch((motivo: unknown) => console.warn('No se pudo sincronizar los mensajes:', motivo));
      }, MESSAGE_SYNC_DEBOUNCE_MS),
    );
  };

  const scheduleFlush = useCallback((convId: string) => {
    scheduleFlushRef.current(convId);
  }, []);

  const enqueueRemoteMessage = useCallback(
    (convId: string, message: Message) => {
      if (!remote) return;
      const queue = pendingMessagesRef.current.get(convId) ?? [];
      queue.push(message);
      pendingMessagesRef.current.set(convId, queue);
      scheduleFlush(convId);
    },
    [remote, scheduleFlush],
  );

  return {
    pendingCreatesRef,
    pendingMessagesRef,
    resolveLiveConvId,
    rememberIdAlias,
    resolveRemoteId,
    scheduleFlush,
    enqueueRemoteMessage,
  };
}
