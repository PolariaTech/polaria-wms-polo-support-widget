import { useEffect, useRef, useState } from 'react';
import { ChatButton } from './components/ChatButton';
import { ChatModal } from './components/ChatModal';
import { useConversations } from './hooks/useConversations';
import { useChat } from './hooks/useChat';
import { useLimpiezaAlEnviar } from './hooks/useLimpiezaAlEnviar';
import { useVentanaWidget } from './hooks/useVentanaWidget';
import { useAccionesWidget } from './hooks/useAccionesWidget';
import { construirVistaChatModal } from './vistaChatModal';
import { onAuthError, type TokenAuthError } from './lib/authToken';
import { showAuthSessionError } from './lib/alerts';
import { avisarFallo } from './lib/avisarFallo';
import { registerChatCloseHandler } from './lib/widgetHostBridge';
import { esPolo } from './lib/backendConfig';
import { PoloBubble } from './components/PoloBubble';

function App() {
  const conv = useConversations();
  const chat = useChat({
    ensureConversation: conv.ensureConversation,
    resolveConversationIdForN8n: conv.resolveConversationIdForN8n,
    persistUserMessageForN8n: conv.persistUserMessageForN8n,
    addMessage: conv.addMessage,
    replaceMessage: conv.replaceMessage,
    setConversationTitle: conv.setConversationTitle,
  });
  // Borrador del campo: vive aquí y no en ChatModal, para sobrevivir a minimizar.
  const draftRef = useRef('');
  // Con el chat minimizado el campo no está montado: aquí se vacía el texto al salir el archivo enviado.
  useLimpiezaAlEnviar(chat.selectedMedia !== null, chat.isSending, () => {
    draftRef.current = '';
  });

  const ventana = useVentanaWidget(chat.isSending);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const acciones = useAccionesWidget({ conv, chat, ventana, setLightboxSrc, draftRef });
  const { closeChat } = acciones;

  useEffect(() => registerChatCloseHandler(closeChat), [closeChat]);

  useEffect(() => {
    return onAuthError((_err: TokenAuthError) => {
      // Con polo el chat queda abierto: el aviso de sesión va dentro de la ventana o en el globo.
      if (!esPolo()) closeChat();
      showAuthSessionError().catch(avisarFallo('[App] no se pudo mostrar el aviso de sesión'));
    });
  }, [closeChat]);

  const vista = construirVistaChatModal({ conv, chat, ventana, acciones, lightboxSrc, setLightboxSrc, draftRef });

  return (
    <>
      {!ventana.isOpen && <ChatButton onClick={ventana.openChat} hasUnread={ventana.hasUnread} />}
      {!ventana.isOpen && esPolo() && <PoloBubble />}

      {ventana.isOpen && (
        <ChatModal modal={vista.modal} history={vista.history} chat={vista.chat} lightbox={vista.lightbox} />
      )}
    </>
  );
}

export default App;
