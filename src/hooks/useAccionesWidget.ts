import { useCallback } from 'react';
import { releaseSelectedMedia } from '../lib/selectedMedia';
import { quitarAviso } from '../lib/poloAlerts';
import type { useConversations } from './useConversations';
import type { useChat } from './useChat';
import type { useVentanaWidget } from './useVentanaWidget';

interface AccionesWidgetArgs {
  conv: ReturnType<typeof useConversations>;
  chat: ReturnType<typeof useChat>;
  ventana: ReturnType<typeof useVentanaWidget>;
  setLightboxSrc: (src: string | null) => void;
  draftRef: { current: string };
}

/** Acciones del widget: limpiar el archivo y la imagen pendientes, empezar una conversación nueva y cerrar reiniciando. */
export function useAccionesWidget({ conv, chat, ventana, setLightboxSrc, draftRef }: AccionesWidgetArgs) {
  const { hideChat, setIsFullscreen, setHistoryOpen } = ventana;

  const quitarArchivo = useCallback(() => {
    releaseSelectedMedia(chat.selectedMedia, chat.isSending);
    chat.setSelectedMedia(null);
  }, [chat]);

  const resetWidget = useCallback(() => {
    setIsFullscreen(false);
    setHistoryOpen(false);
    conv.startNewConversation();
    chat.setSelectedImage(null);
    quitarArchivo();
    quitarAviso();
    setLightboxSrc(null);
    draftRef.current = '';
  }, [conv, chat, quitarArchivo, setIsFullscreen, setHistoryOpen, setLightboxSrc, draftRef]);

  const closeChat = useCallback(() => hideChat(resetWidget), [hideChat, resetWidget]);

  const handleNewConversation = useCallback(() => {
    conv.startNewConversation();
    chat.setSelectedImage(null);
    quitarArchivo();
    quitarAviso();
    setLightboxSrc(null);
  }, [conv, chat, quitarArchivo, setLightboxSrc]);

  return { quitarArchivo, closeChat, handleNewConversation };
}
