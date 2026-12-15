/**
 * useMediaSend — envío de video e imagen con subida directa a S3 (backend polo).
 *
 * Flujo: se confirma la conversación, se sube el archivo, se guarda la vista
 * previa local, se muestra el mensaje de usuario, se persiste y se envía el
 * `media_key` a la ruta de mensajes. Si la subida falla o se cancela, la selección se conserva.
 */
import { useCallback, useRef, useState } from 'react';
import type { Message, MessageType, SelectedMedia } from '../types';
import { uploadMediaFile } from '../lib/archivos';
import { rememberLocalPreview } from '../lib/archivosLectura';
import { buildMediaMessage } from '../lib/mediaMessage';
import { sendReply, type ReplyContext } from '../lib/sendReply';
import { t } from '../i18n';

export interface UseMediaSendArgs {
  /** Contexto de streaming del chat; sin él el envío usa siempre la respuesta completa. */
  replyContext?: ReplyContext;
  ensureConversation: () => string;
  /** Resuelve el id que n8n debe usar como session key (UUID remoto en embed). */
  resolveConversationIdForN8n: (convId: string) => Promise<string>;
  /** Persiste el mensaje de usuario y devuelve `message_id` para el body de la ruta de mensajes. */
  persistUserMessageForN8n: (convId: string, message: Message) => Promise<string>;
  addMessage: (
    convId: string,
    role: 'user' | 'ai',
    type: MessageType,
    content: string,
    timestamp?: number,
    titleOverride?: string,
    isError?: boolean,
    syncRemote?: boolean,
  ) => void;
}

/** Argumentos del envío más el estado y los setters del hook que el envío necesita. */
interface ContextoMedia extends UseMediaSendArgs {
  selectedMedia: SelectedMedia | null;
  setSelectedMedia: (media: SelectedMedia | null) => void;
  setUploadProgress: (fraction: number | null) => void;
  setIsSending: (valor: boolean) => void;
  isSendingRef: { current: boolean };
  controllerRef: { current: AbortController | null };
}

interface SubidaArgs {
  media: SelectedMedia;
  convId: string;
  n8nConvId: string;
  signal: AbortSignal;
  onProgress: (fraction: number) => void;
  addMessage: UseMediaSendArgs['addMessage'];
}

function esAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

/** Devuelve la clave del archivo, o null si la subida falló o se canceló (ya avisó al chat). */
async function subirMedia(args: SubidaArgs): Promise<string | null> {
  try {
    return await uploadMediaFile({
      file: args.media.file,
      contentType: args.media.contentType,
      conversationId: args.n8nConvId,
      onProgress: args.onProgress,
      signal: args.signal,
    });
  } catch (error) {
    if (!esAbort(error)) {
      args.addMessage(args.convId, 'ai', 'text', t('fileUploadFailed'), Date.now(), undefined, true);
    }
    return null;
  }
}

/** Sube la media, la muestra en el chat, la persiste y envía su clave a la ruta de mensajes. */
async function ejecutarEnvio(
  ctx: ContextoMedia,
  media: SelectedMedia,
  convId: string,
  sentAt: number,
  signal: AbortSignal,
  caption: string,
): Promise<void> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    ctx.addMessage(convId, 'ai', 'text', t('offlineError'), Date.now(), undefined, true);
    return;
  }
  const n8nConvId = await ctx.resolveConversationIdForN8n(convId);
  const key = await subirMedia({
    media,
    convId,
    n8nConvId,
    signal,
    onProgress: (fraction) => ctx.setUploadProgress(fraction),
    addMessage: ctx.addMessage,
  });
  if (key === null) return;

  rememberLocalPreview(key, media.previewUrl);
  ctx.addMessage(convId, 'user', media.tipo, key, sentAt, caption || undefined, undefined, false);
  ctx.setSelectedMedia(null);

  const messageId = await ctx.persistUserMessageForN8n(convId, {
    role: 'user',
    type: media.tipo,
    content: key,
    caption: caption || undefined,
    timestamp: sentAt,
  });
  const reply = await sendReply(
    buildMediaMessage({
      tipo: media.tipo,
      key,
      conversationId: n8nConvId,
      messageId,
      caption: caption || undefined,
    }),
    convId,
    ctx.replyContext,
  );
  ctx.addMessage(convId, 'ai', 'text', reply.text, Date.now(), undefined, reply.isError);
  ctx.replyContext?.clear();
}

/** Envío de la media seleccionada, con el guard síncrono y el cierre del estado de envío. */
async function enviarMedia(ctx: ContextoMedia, rawText: string): Promise<void> {
  if (ctx.isSendingRef.current || !ctx.selectedMedia) return;

  const media = ctx.selectedMedia;
  const caption = rawText.trim();
  const capturedConvId = ctx.ensureConversation();
  const sentAt = Date.now();
  const controller = new AbortController();

  ctx.controllerRef.current = controller;
  ctx.isSendingRef.current = true;
  ctx.setIsSending(true);
  ctx.setUploadProgress(null);

  try {
    await ejecutarEnvio(ctx, media, capturedConvId, sentAt, controller.signal, caption);
  } catch (error) {
    console.warn('[useMediaSend] no se pudo enviar el archivo:', error);
    ctx.addMessage(capturedConvId, 'ai', 'text', t('connectionError'), Date.now(), undefined, true);
  } finally {
    ctx.replyContext?.clear();
    ctx.isSendingRef.current = false;
    ctx.setIsSending(false);
    ctx.setUploadProgress(null);
    ctx.controllerRef.current = null;
  }
}

export function useMediaSend({
  ensureConversation,
  resolveConversationIdForN8n,
  persistUserMessageForN8n,
  addMessage,
  replyContext,
}: UseMediaSendArgs) {
  const [selectedMedia, setSelectedMedia] = useState<SelectedMedia | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isSending, setIsSending] = useState(false);
  // Espejo síncrono de `isSending`: evita dos envíos si se llama antes de un re-render.
  const isSendingRef = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);

  const cancelUpload = useCallback((): void => {
    controllerRef.current?.abort();
  }, []);

  const sendMedia = useCallback(
    (rawText: string): Promise<void> =>
      enviarMedia(
        {
          ensureConversation,
          resolveConversationIdForN8n,
          persistUserMessageForN8n,
          addMessage,
          selectedMedia,
          setSelectedMedia,
          setUploadProgress,
          setIsSending,
          isSendingRef,
          controllerRef,
          replyContext,
        },
        rawText,
      ),
    [selectedMedia, ensureConversation, resolveConversationIdForN8n, persistUserMessageForN8n, addMessage, replyContext],
  );

  return { selectedMedia, setSelectedMedia, uploadProgress, isSending, cancelUpload, sendMedia };
}
