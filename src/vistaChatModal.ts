import type { useConversations } from './hooks/useConversations';
import type { useChat } from './hooks/useChat';
import type { useVentanaWidget } from './hooks/useVentanaWidget';
import type { useAccionesWidget } from './hooks/useAccionesWidget';

interface VistaChatModalArgs {
  conv: ReturnType<typeof useConversations>;
  chat: ReturnType<typeof useChat>;
  ventana: ReturnType<typeof useVentanaWidget>;
  acciones: ReturnType<typeof useAccionesWidget>;
  lightboxSrc: string | null;
  setLightboxSrc: (src: string | null) => void;
  draftRef: { current: string };
}

/** Grupo history de ChatModal. Borrar la conversación activa o todas vacía también el borrador. */
function construirHistorial({ conv, ventana, acciones, draftRef }: Pick<VistaChatModalArgs, 'conv' | 'ventana' | 'acciones' | 'draftRef'>) {
  return {
    conversations: conv.conversations,
    currentConversationId: conv.currentConversationId,
    onSelect: conv.loadConversation,
    onNewConversation: acciones.handleNewConversation,
    onDeleteConversation: (idConversacion: string) => {
      if (idConversacion === conv.currentConversationId) draftRef.current = '';
      conv.deleteConversation(idConversacion);
    },
    onClearAll: () => {
      draftRef.current = '';
      conv.clearAllConversations();
    },
    isOpen: ventana.historyOpen,
    onToggle: ventana.toggleHistory,
    onClose: ventana.closeHistory,
  };
}

/**
 * True si la respuesta en curso es de la conversación visible. Sin respuesta en curso no hay
 * nada que comparar (solo hay un envío a la vez). Se comparan ids resueltos: en embed el id `conv_*` pasa a su UUID remoto al enviar.
 */
function isReplyInVisibleConversation(conv: ReturnType<typeof useConversations>, replyConvId: string | null): boolean {
  if (replyConvId === null) return true;
  if (conv.currentConversationId === null) return false;
  return conv.resolveLiveConvId(replyConvId) === conv.resolveLiveConvId(conv.currentConversationId);
}

/** Arma los cuatro grupos de props que recibe ChatModal a partir del estado del widget. */
export function construirVistaChatModal({ conv, chat, ventana, acciones, lightboxSrc, setLightboxSrc, draftRef }: VistaChatModalArgs) {
  const enConversacionVisible = isReplyInVisibleConversation(conv, chat.replyInProgress?.convId ?? null);
  return {
    modal: {
      animateIn: ventana.animateIn,
      isFullscreen: ventana.isFullscreen,
      onToggleFullscreen: ventana.toggleFullscreen,
      onMinimize: ventana.minimizeChat,
      onClose: acciones.closeChat,
    },
    history: construirHistorial({ conv, ventana, acciones, draftRef }),
    chat: {
      visibleMessages: conv.visibleMessages,
      isSending: chat.isSending,
      selectedImage: chat.selectedImage,
      onImageSelected: chat.setSelectedImage,
      onImageRemoved: () => chat.setSelectedImage(null),
      onSend: chat.sendMessage,
      media: {
        selected: chat.selectedMedia,
        progress: chat.uploadProgress,
        onSelected: chat.setSelectedMedia,
        onRemoved: acciones.quitarArchivo,
        onCancel: chat.cancelUpload,
      },
      draftRef,
      replyInProgress: enConversacionVisible ? chat.replyInProgress : null,
      isWorking: enConversacionVisible ? chat.isWorking : false,
    },
    lightbox: {
      src: lightboxSrc,
      onOpen: setLightboxSrc,
      onClose: () => setLightboxSrc(null),
    },
  };
}
