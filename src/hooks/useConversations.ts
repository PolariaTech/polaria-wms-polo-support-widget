/**
 * useConversations — historial de conversaciones.
 * Local: localStorage. Remoto (embed): GET/POST API WMS con debounce en mensajes.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Conversation, Message, MessageRole, MessageType } from '../types';
import {
  addMessage as addMessageToList,
  CONVERSATIONS_STORAGE_KEY,
  createConversation,
  getConversationRepository,
  isRemoteConversationMode,
  loadConversations,
  newMessageId,
  replaceMessageContent,
  saveConversations,
} from '../lib/storage';
import { showStorageQuotaError } from '../lib/alerts';
import { captionForType } from '../lib/messageMedia';
import { applyConversationTitle } from '../lib/conversationTitle';
import { adoptServerConversation, isRemoteConversationId } from './conversations/remoteIds';
import { useRemoteSync } from './conversations/useRemoteSync';
import { useConversationActions } from './conversations/useConversationActions';
import type { UseConversationsResult } from './conversations/types';

export type { UseConversationsResult } from './conversations/types';

let quotaWarningShown = false;

export function useConversations(): UseConversationsResult {
  const remote = isRemoteConversationMode();
  const repo = useMemo(() => {
    void remote; // invalidar memo si el embed cambia local ↔ remoto
    return getConversationRepository();
  }, [remote]);

  const [conversations, setConversations] = useState<Conversation[]>(() =>
    remote ? [] : loadConversations(),
  );
  const conversationsRef = useRef<Conversation[]>(conversations);
  conversationsRef.current = conversations;
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const currentConversationIdRef = useRef<string | null>(null);

  const setCurrentConversationIdSynced = useCallback((conversationId: string | null) => {
    currentConversationIdRef.current = conversationId;
    setCurrentConversationId(conversationId);
  }, []);

  const {
    pendingCreatesRef,
    pendingMessagesRef,
    resolveLiveConvId,
    rememberIdAlias,
    resolveRemoteId,
    scheduleFlush,
    enqueueRemoteMessage,
  } = useRemoteSync({
    remote,
    repo,
    setConversations,
    currentConversationIdRef,
    setCurrentConversationIdSynced,
  });

  // Carga inicial remota
  useEffect(() => {
    if (!remote) return;
    let cancelled = false;
    void (async () => {
      try {
        const list = await repo.list();
        if (cancelled) return;
        setConversations(list);
      } catch (err) {
        // No mezclar ids locales `conv_*` del cache: romperían POST .../:id/mensajes (400).
        console.warn('No se pudo cargar historial remoto; se inicia vacío:', err);
        if (!cancelled) setConversations([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [remote, repo]);

  // Persistencia local (fallback / cache)
  useEffect(() => {
    if (remote) {
      // Mirror opcional en local como cache offline
      saveConversations(conversations);
      return;
    }
    const saved = saveConversations(conversations);
    if (!saved && !quotaWarningShown) {
      quotaWarningShown = true;
      showStorageQuotaError().catch((motivo: unknown) => console.warn('No se pudo mostrar el aviso de cuota:', motivo));
    }
  }, [conversations, remote]);

  useEffect(() => {
    if (remote) return;
    const handleStorageEvent = (event: StorageEvent) => {
      if (event.key !== CONVERSATIONS_STORAGE_KEY) return;
      setConversations(loadConversations());
    };
    window.addEventListener('storage', handleStorageEvent);
    return () => window.removeEventListener('storage', handleStorageEvent);
  }, [remote]);

  const ensureConversation = useCallback((): string => {
    if (currentConversationIdRef.current) return currentConversationIdRef.current;
    const conv = createConversation();
    setConversations((prev) => [conv, ...prev]);
    setCurrentConversationIdSynced(conv.id);

    if (remote) {
      const createPromise = repo
        .create(null)
        .then((serverConv) => {
          rememberIdAlias(conv.id, serverConv.id);
          setConversations((prev) =>
            adoptServerConversation(
              prev,
              (conversationId) => conversationId === conv.id,
              serverConv,
            ),
          );
          if (currentConversationIdRef.current === conv.id) {
            setCurrentConversationIdSynced(serverConv.id);
          }
          // Migrar cola pendiente al id remoto
          const queued = pendingMessagesRef.current.get(conv.id);
          if (queued?.length) {
            pendingMessagesRef.current.delete(conv.id);
            pendingMessagesRef.current.set(serverConv.id, queued);
            scheduleFlush(serverConv.id);
          }
          pendingCreatesRef.current.delete(conv.id);
          return serverConv.id;
        })
        .catch((err) => {
          console.warn('create conversación remota falló:', err);
          pendingCreatesRef.current.delete(conv.id);
          // No devolver el id local: flushMessages debe esperar un UUID real.
          throw err;
        });
      pendingCreatesRef.current.set(conv.id, createPromise);
      // Evita "Unhandled Promise Rejection" si el flush aún no await-ea.
      void createPromise.catch(() => undefined);
    }

    return conv.id;
  }, [
    remote,
    repo,
    scheduleFlush,
    setCurrentConversationIdSynced,
    rememberIdAlias,
    pendingCreatesRef,
    pendingMessagesRef,
  ]);

  const resolveConversationIdForN8n = useCallback(
    async (convId: string): Promise<string> => {
      if (!remote) return resolveLiveConvId(convId);

      const remoteId = await resolveRemoteId(convId);
      if (isRemoteConversationId(remoteId)) return remoteId;

      // Create falló o el id sigue siendo local: un reintento de create
      // (misma lógica que flushMessages) para no mandar `conv_*` a n8n.
      const serverConv = await repo.create(null);
      rememberIdAlias(convId, serverConv.id);
      setConversations((prev) =>
        adoptServerConversation(
          prev,
          (conversationId) => conversationId === convId || conversationId === remoteId,
          serverConv,
        ),
      );
      if (
        currentConversationIdRef.current === convId ||
        currentConversationIdRef.current === remoteId
      ) {
        setCurrentConversationIdSynced(serverConv.id);
      }
      return serverConv.id;
    },
    [
      remote,
      repo,
      resolveLiveConvId,
      resolveRemoteId,
      rememberIdAlias,
      setCurrentConversationIdSynced,
    ],
  );

  const addMessage = useCallback(
    (
      convId: string,
      role: MessageRole,
      type: MessageType,
      content: string,
      timestamp: number = Date.now(),
      titleOverride?: string,
      isError?: boolean,
      syncRemote: boolean = true,
    ) => {
      // Tras create remoto el id pasa de conv_* → UUID; useChat sigue con el id local.
      const liveId = resolveLiveConvId(convId);
      setConversations((prev) =>
        addMessageToList(prev, liveId, role, type, content, timestamp, titleOverride, isError),
      );
      if (!syncRemote) return;
      enqueueRemoteMessage(liveId, {
        role,
        type,
        content,
        timestamp,
        isError,
        caption: captionForType(type, titleOverride),
      });
    },
    [enqueueRemoteMessage, resolveLiveConvId],
  );

  const replaceMessage = useCallback(
    (
      convId: string,
      type: MessageType,
      timestamp: number,
      newContent: string,
      newType?: MessageType,
      syncRemote: boolean = true,
    ) => {
      const liveId = resolveLiveConvId(convId);
      const existing = conversationsRef.current
        .find((conversation) => conversation.id === liveId)
        ?.messages.find((message) => message.type === type && message.timestamp === timestamp);
      setConversations((prev) =>
        replaceMessageContent(prev, liveId, type, timestamp, newContent, newType),
      );
      if (!syncRemote) return;
      // Sync del contenido final (p. ej. URL Cloudinary tras reemplazar data URL)
      enqueueRemoteMessage(liveId, {
        role: 'user',
        type: newType ?? type,
        content: newContent,
        timestamp,
        caption: existing?.caption,
      });
    },
    [enqueueRemoteMessage, resolveLiveConvId],
  );

  const setConversationTitle = useCallback(
    (convId: string, title: string) => {
      const liveId = resolveLiveConvId(convId);
      setConversations((prev) => applyConversationTitle(prev, liveId, title));
    },
    [resolveLiveConvId],
  );

  /**
   * Guarda el mensaje de usuario y devuelve el id para el body de n8n (POL-291).
   * En embed espera el `id_mensaje` de la API; en local genera un id estable.
   */
  const persistUserMessageForN8n = useCallback(
    async (convId: string, message: Message): Promise<string> => {
      if (!remote) {
        return message.id?.trim() || newMessageId();
      }
      const remoteId = await resolveConversationIdForN8n(convId);
      return repo.appendMessage(remoteId, message);
    },
    [remote, repo, resolveConversationIdForN8n],
  );

  const {
    startNewConversation,
    loadConversation,
    deleteConversation,
    clearAllConversations,
  } = useConversationActions({
    remote,
    repo,
    conversations,
    setConversations,
    currentConversationIdRef,
    setCurrentConversationIdSynced,
    resolveRemoteId,
  });

  const visibleMessages = useMemo(() => {
    if (!currentConversationId) return [];
    return conversations.find((conversation) => conversation.id === currentConversationId)?.messages ?? [];
  }, [conversations, currentConversationId]);

  return {
    conversations,
    currentConversationId,
    visibleMessages,
    ensureConversation,
    resolveLiveConvId,
    resolveConversationIdForN8n,
    persistUserMessageForN8n,
    addMessage,
    replaceMessage,
    setConversationTitle,
    startNewConversation,
    loadConversation,
    deleteConversation,
    clearAllConversations,
  };
}
