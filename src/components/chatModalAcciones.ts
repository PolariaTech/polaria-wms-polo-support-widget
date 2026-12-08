import type { ChatProps, HistoryProps } from './chatModalTipos';

interface AccionesHistorialArgs {
  isFullscreen: boolean;
  history: HistoryProps;
  chat: ChatProps;
  draftRef: { current: string };
}

/**
 * Acciones del historial. Modo modal compacto: no hay espacio para mostrar historial + conversación
 * a la vez, así que elegir/crear una conversación regresa automáticamente a
 * verla. Modo pantalla completa: el sidebar es persistente (como Gemini/
 * ChatGPT/Claude), así que se queda abierto y solo cambia qué está activa.
 */
export function crearAccionesHistorial({ isFullscreen, history, chat, draftRef }: AccionesHistorialArgs) {
  const handleSelectConversation = (conversacionId: string) => {
    chat.onImageRemoved();
    chat.media.onRemoved();
    // Elegir la conversación que ya está activa no es un cambio: el borrador se conserva.
    if (conversacionId !== history.currentConversationId) draftRef.current = '';
    history.onSelect(conversacionId);
    if (!isFullscreen) history.onClose();
  };

  const handleNewConversation = () => {
    draftRef.current = '';
    history.onNewConversation();
    if (!isFullscreen) history.onClose();
  };

  return { handleSelectConversation, handleNewConversation };
}
