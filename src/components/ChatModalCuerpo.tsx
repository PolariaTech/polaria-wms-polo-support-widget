import { HistorySidebar } from './HistorySidebar';
import { ChatModalColumna } from './ChatModalColumna';
import { crearAccionesHistorial } from './chatModalAcciones';
import { claseRaiz } from './chatModalEstilos';
import type { ChatModalProps } from './chatModalTipos';
import { tamanoCompacto } from '../config';

interface ChatModalCuerpoProps extends ChatModalProps {
  polo: boolean;
  lateral: { montado: boolean; saliendo: boolean };
  isUploading: boolean;
  esperaLarga: boolean;
  escuchando: boolean;
  draftRef: { current: string };
  onEscuchandoChange: (valor: boolean) => void;
}

/** Fila del contenido: historial lateral (con polo, animado al salir) y la columna del chat. */
export function ChatModalCuerpo(props: ChatModalCuerpoProps) {
  const { modal, history, chat, lightbox, polo, lateral, isUploading, esperaLarga, escuchando, draftRef, onEscuchandoChange } = props;
  const tamano = tamanoCompacto(polo);
  const { handleSelectConversation, handleNewConversation } = crearAccionesHistorial({
    isFullscreen: modal.isFullscreen,
    history,
    chat,
    draftRef,
  });

  // Modo compacto: elegir o crear una conversación regresa a verla (ver chatModalAcciones.ts).
  const barraHistorial = (
    <HistorySidebar
      conversations={history.conversations}
      currentConversationId={history.currentConversationId}
      onSelect={handleSelectConversation}
      onNewConversation={handleNewConversation}
      onDeleteConversation={history.onDeleteConversation}
      onClearAll={history.onClearAll}
      onCollapse={history.onClose}
    />
  );

  return (
    <div
      id="chat-scale-root"
      className={claseRaiz(polo, modal.isFullscreen)}
      style={polo ? { minWidth: tamano.width, minHeight: tamano.height } : undefined}
    >
      {lateral.montado &&
        (polo ? <div className={lateral.saliendo ? 'polo-lateral polo-lateral-saliendo' : 'polo-lateral'}>{barraHistorial}</div> : barraHistorial)}

      <ChatModalColumna
        modal={modal}
        history={history}
        chat={chat}
        onOpenLightbox={lightbox.onOpen}
        isUploading={isUploading}
        esperaLarga={esperaLarga}
        escuchando={escuchando}
        draftRef={draftRef}
        onEscuchandoChange={onEscuchandoChange}
        onSelectConversation={handleSelectConversation}
        onNewConversation={handleNewConversation}
      />
    </div>
  );
}
