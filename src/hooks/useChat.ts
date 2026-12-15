/**
 * useChat — flujo de envío de mensajes (texto y/o imagen) a la ruta de mensajes
 * (portado de sendMessage/finishAiReply en js/chat.js).
 *
 * La condición de carrera del turno de IA se resuelve capturando
 * `capturedConvId` de forma síncrona, antes de cualquier `await`. En modo
 * remoto el id local `conv_*` puede remapease a UUID mientras n8n responde;
 * `addMessage` / `replaceMessage` resuelven ese alias para no perder la burbuja.
 *
 * Para n8n se usa `resolveConversationIdForN8n`: en embed es el UUID de
 * Supabase (`id_conversacion`), no el `conv_*` temporal del cliente.
 *
 * POL-291: antes del POST a n8n se persiste el mensaje de usuario y se envía
 * `message_id` = `widget_mensaje.id_mensaje` (estable en reintentos JWT).
 */
import { useCallback, useMemo, useRef, useState } from 'react';
import type { Message, MessageType, SelectedImage, SelectedMedia } from '../types';
import { uploadToCloudinary } from '../lib/cloudinary';
import { getBackendConfig } from '../lib/backendConfig';
import { setCard } from '../lib/cardStore';
import { buildImageMessage, buildTextMessage, type N8nReply } from '../lib/messagesApi';
import { sendReply, type ReplyContext } from '../lib/sendReply';
import { t } from '../i18n';
import { useMediaSend } from './useMediaSend';
import { useReplyInProgress, type ReplyInProgress } from './useReplyInProgress';

export interface UseChatArgs {
  ensureConversation: () => string;
  /** Resuelve el id que n8n debe usar como session key (UUID remoto en embed). */
  resolveConversationIdForN8n: (convId: string) => Promise<string>;
  /** Persiste el mensaje de usuario y devuelve `message_id` para el body de n8n. */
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
  replaceMessage: (
    convId: string,
    type: MessageType,
    timestamp: number,
    newContent: string,
    newType?: MessageType,
    syncRemote?: boolean,
  ) => void;
  /** Fija el título local de la conversación cuando la respuesta trae `conversationTitle` (POL-514). */
  setConversationTitle: (convId: string, title: string) => void;
}

export interface UseChatResult {
  isSending: boolean;
  selectedImage: SelectedImage | null;
  setSelectedImage: (image: SelectedImage | null) => void;
  sendMessage: (text: string) => Promise<void>;
  selectedMedia: SelectedMedia | null;
  setSelectedMedia: (media: SelectedMedia | null) => void;
  uploadProgress: number | null;
  cancelUpload: () => void;
  replyInProgress: ReplyInProgress | null;
  isWorking: boolean;
}

/** Argumentos del hook más el estado y los setters que el envío necesita. */
interface ContextoChat extends UseChatArgs {
  selectedImage: SelectedImage | null;
  setSelectedImage: (image: SelectedImage | null) => void;
  selectedMedia: SelectedMedia | null;
  sendMedia: (rawText: string) => Promise<void>;
  isSendingRef: { current: boolean };
  setIsSending: (valor: boolean) => void;
  replyContext: ReplyContext;
}

/** Si la respuesta (no un error) trae título de conversación, lo fija en la conversación. */
function applyReplyConversationTitle(ctx: ContextoChat, convId: string, reply: N8nReply): void {
  if (reply.isError || reply.conversationTitle === undefined) return;
  ctx.setConversationTitle(convId, reply.conversationTitle);
}

/** Envío de una imagen: se muestra al instante, se sube a Cloudinary y su URL va a la ruta de mensajes con el pie. */
async function enviarImagen(
  ctx: ContextoChat,
  convId: string,
  sentAt: number,
  imagen: SelectedImage,
  texto: string,
): Promise<void> {
  // Se persiste primero con la Data URL local para que se vea de
  // inmediato mientras se sube a Cloudinary en segundo plano. Si hay
  // caption, se usa como título de la conversación en vez del default
  // "Imagen" (ver storage.ts). syncRemote=false: el id_mensaje se
  // obtiene al persistir el contenido final (URL) antes de n8n.
  ctx.addMessage(convId, 'user', 'image', imagen.data, sentAt, texto || undefined, undefined, false);

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    ctx.replaceMessage(convId, 'image', sentAt, t('imageSendFailed'), 'text', false);
    ctx.addMessage(convId, 'ai', 'text', t('offlineError'), Date.now(), undefined, true);
    return;
  }

  let imageUrl: string;
  try {
    imageUrl = await uploadToCloudinary(imagen.data, imagen.type);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    // Reemplaza el base64 local por un placeholder corto: si se deja el
    // Data URL (hasta ~6.7MB para una imagen de 5MB) persistido para
    // siempre en localStorage, unas pocas fallas agotan la cuota del
    // navegador (~5-10MB) y todo guardado futuro empieza a fallar en silencio.
    ctx.replaceMessage(convId, 'image', sentAt, t('imageSendFailed'), 'text', false);
    ctx.addMessage(convId, 'ai', 'text', t('imageProcessError', { message }), Date.now(), undefined, true);
    return;
  }

  ctx.replaceMessage(convId, 'image', sentAt, imageUrl, 'image', false);

  const n8nConvId = await ctx.resolveConversationIdForN8n(convId);
  const messageId = await ctx.persistUserMessageForN8n(convId, {
    role: 'user',
    type: 'image',
    content: imageUrl,
    caption: texto || undefined,
    timestamp: sentAt,
  });

  // Un solo POST: image_url + pie en message_text/image_caption (POL-245/291).
  const imageReply = await sendReply(
    buildImageMessage(imageUrl, n8nConvId, messageId, texto || undefined),
    convId,
    ctx.replyContext,
  );
  ctx.addMessage(convId, 'ai', 'text', imageReply.text, Date.now(), undefined, imageReply.isError);
  applyReplyConversationTitle(ctx, convId, imageReply);
  ctx.replyContext.clear();
}

/** Envío de texto: se muestra al instante, se persiste y se envía a la ruta de mensajes. */
async function enviarTexto(ctx: ContextoChat, convId: string, sentAt: number, texto: string): Promise<void> {
  // syncRemote=false: persistUserMessageForN8n guarda una sola vez y
  // obtiene id_mensaje antes de la ruta de mensajes (POL-291).
  ctx.addMessage(convId, 'user', 'text', texto, sentAt, undefined, undefined, false);

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    ctx.addMessage(convId, 'ai', 'text', t('offlineError'), Date.now(), undefined, true);
    return;
  }

  const n8nConvId = await ctx.resolveConversationIdForN8n(convId);
  const messageId = await ctx.persistUserMessageForN8n(convId, {
    role: 'user',
    type: 'text',
    content: texto,
    timestamp: sentAt,
  });
  const reply = await sendReply(buildTextMessage(texto, n8nConvId, messageId), convId, ctx.replyContext);
  const repliedAt = Date.now();
  if (reply.card?.type === 'manual') {
    // La tarjeta de manual guarda a qué turno pertenece, para enviar el pulgar a /feedback (T027).
    setCard(repliedAt, { ...reply.card, target: { conversationId: n8nConvId, messageId } });
  } else if (reply.card !== undefined) {
    setCard(repliedAt, reply.card);
  }
  ctx.addMessage(convId, 'ai', 'text', reply.text, repliedAt, undefined, reply.isError);
  applyReplyConversationTitle(ctx, convId, reply);
  ctx.replyContext.clear();
}

/** Envío completo: guard síncrono, media en polo, imagen o texto, y cierre del estado de envío. */
async function enviarMensaje(ctx: ContextoChat, rawText: string): Promise<void> {
  if (getBackendConfig().backend === 'polo' && ctx.selectedMedia) {
    await ctx.sendMedia(rawText);
    return;
  }
  if (ctx.isSendingRef.current) return;

  const capturedText = rawText.trim();
  const capturedImage = ctx.selectedImage;
  if (!capturedText && !capturedImage) return;

  const capturedConvId = ctx.ensureConversation();
  const sentAt = Date.now();

  ctx.isSendingRef.current = true;
  ctx.setSelectedImage(null);
  ctx.setIsSending(true);

  try {
    if (capturedImage) {
      await enviarImagen(ctx, capturedConvId, sentAt, capturedImage, capturedText);
    } else {
      await enviarTexto(ctx, capturedConvId, sentAt, capturedText);
    }
  } catch (err) {
    console.warn('[useChat] no se pudo resolver conversation_id / message_id para n8n:', err);
    ctx.addMessage(capturedConvId, 'ai', 'text', t('connectionError'), Date.now(), undefined, true);
  } finally {
    ctx.replyContext.clear();
    ctx.isSendingRef.current = false;
    ctx.setIsSending(false);
  }
}

export function useChat({
  ensureConversation,
  resolveConversationIdForN8n,
  persistUserMessageForN8n,
  addMessage,
  replaceMessage,
  setConversationTitle,
}: UseChatArgs): UseChatResult {
  const [isSending, setIsSending] = useState(false);
  const [selectedImage, setSelectedImage] = useState<SelectedImage | null>(null);
  // Espejo síncrono de `isSending`: el guard de abajo necesita el valor real
  // en el instante exacto de la llamada, no el de la última vez que React
  // renderizó — dos llamadas a `sendMessage` disparadas antes de un re-render
  // (ej. Enter mantenido presionado) verían el mismo `isSending` state stale.
  const isSendingRef = useRef(false);
  const replyState = useReplyInProgress();
  const replyContext: ReplyContext = useMemo(
    () => ({ handlers: replyState.handlers, clear: replyState.clear, drain: replyState.drain }),
    [replyState.handlers, replyState.clear, replyState.drain],
  );
  const media = useMediaSend({
    ensureConversation,
    resolveConversationIdForN8n,
    persistUserMessageForN8n,
    addMessage,
    replyContext,
  });
  const { selectedMedia, sendMedia } = media;

  const sendMessage = useCallback(
    (rawText: string) =>
      enviarMensaje(
        {
          ensureConversation,
          resolveConversationIdForN8n,
          persistUserMessageForN8n,
          addMessage,
          replaceMessage,
          setConversationTitle,
          selectedImage,
          setSelectedImage,
          selectedMedia,
          sendMedia,
          isSendingRef,
          setIsSending,
          replyContext,
        },
        rawText,
      ),
    [selectedImage, selectedMedia, sendMedia, ensureConversation, resolveConversationIdForN8n, persistUserMessageForN8n, addMessage, replaceMessage, setConversationTitle, replyContext],
  );

  return {
    isSending: isSending || media.isSending,
    selectedImage,
    setSelectedImage,
    sendMessage,
    selectedMedia,
    setSelectedMedia: media.setSelectedMedia,
    uploadProgress: media.uploadProgress,
    cancelUpload: media.cancelUpload,
    replyInProgress: replyState.replyInProgress,
    isWorking: replyState.isWorking,
  };
}
