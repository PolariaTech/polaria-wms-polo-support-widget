import type { Message } from '../types';
import { esPolo } from '../lib/backendConfig';
import { Header } from './Header';
import { MessagesArea } from './MessagesArea';
import { InputFooter, type FooterMedia } from './InputFooter';
import { HistoryOverlay } from './HistoryOverlay';
import { PoloCard } from './PoloCard';
import type { ChatProps, HistoryProps, ModalProps } from './chatModalTipos';

interface ZonaMensajesProps {
  messages: Message[];
  isSending: boolean;
  isUploading: boolean;
  esperaLarga: boolean;
  replyInProgress?: { text: string } | null;
  media: FooterMedia;
  onImageClick: (src: string) => void;
  onAskStep: (prompt: string) => void;
}

/** Mensajes con la tarjeta de Polo anclada arriba: la tarjeta va fuera de `#messages-container` (solo polo). */
function ZonaMensajes({ messages, isSending, isUploading, esperaLarga, replyInProgress, media, onImageClick, onAskStep }: ZonaMensajesProps) {
  const conTarjeta = esPolo() && (isUploading || esperaLarga);
  return (
    <div className={`relative flex flex-col flex-1 min-h-0 ${conTarjeta ? 'polo-con-tarjeta' : ''}`}>
      <MessagesArea
        messages={messages}
        isSending={isSending}
        isUploading={isUploading}
        esperaLarga={esperaLarga}
        replyInProgress={replyInProgress}
        onImageClick={onImageClick}
        onAskStep={onAskStep}
      />
      {esPolo() && isUploading && media.selected && (
        <PoloCard modo="subida" nombre={media.selected.name} progress={media.progress} onCancel={media.onCancel} />
      )}
      {esPolo() && esperaLarga && <PoloCard modo="espera" />}
    </div>
  );
}

interface ConversacionChatProps {
  chat: ChatProps;
  currentConversationId: string | null;
  isUploading: boolean;
  esperaLarga: boolean;
  draftRef: { current: string };
  onOpenLightbox: (src: string) => void;
  onEscuchandoChange: (valor: boolean) => void;
}

/** Mensajes de la conversación y, debajo, el campo de envío (se remonta al cambiar de conversación). */
function ConversacionChat(props: ConversacionChatProps) {
  const { chat, currentConversationId, isUploading, esperaLarga, draftRef, onOpenLightbox, onEscuchandoChange } = props;
  return (
    <>
      <ZonaMensajes
        messages={chat.visibleMessages}
        isSending={chat.isSending}
        isUploading={isUploading}
        esperaLarga={esperaLarga}
        replyInProgress={chat.replyInProgress}
        media={chat.media}
        onImageClick={onOpenLightbox}
        onAskStep={chat.onSend}
      />
      <InputFooter
        key={currentConversationId}
        selectedImage={chat.selectedImage}
        onImageSelected={chat.onImageSelected}
        onImageRemoved={chat.onImageRemoved}
        onPreviewClick={onOpenLightbox}
        onSend={chat.onSend}
        isSending={chat.isSending}
        media={chat.media}
        draftRef={draftRef}
        onEscuchandoChange={onEscuchandoChange}
      />
    </>
  );
}

interface ChatModalColumnaProps {
  modal: ModalProps;
  history: HistoryProps;
  chat: ChatProps;
  onOpenLightbox: (src: string) => void;
  isUploading: boolean;
  esperaLarga: boolean;
  escuchando: boolean;
  draftRef: { current: string };
  onEscuchandoChange: (valor: boolean) => void;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
}

/** Columna del chat: encabezado y, según el modo, el historial en overlay o la conversación con su campo de envío. */
export function ChatModalColumna(props: ChatModalColumnaProps) {
  const { modal, history, chat, escuchando, onSelectConversation, onNewConversation } = props;
  return (
    <div className="flex flex-col h-full flex-1 min-w-0">
      <Header
        onMinimize={modal.onMinimize}
        onClose={modal.onClose}
        isFullscreen={modal.isFullscreen}
        onToggleFullscreen={modal.onToggleFullscreen}
        historyOpen={history.isOpen}
        onToggleHistory={history.onToggle}
        escuchando={escuchando}
      />

      {!modal.isFullscreen && history.isOpen ? (
        <HistoryOverlay
          conversations={history.conversations}
          currentConversationId={history.currentConversationId}
          onSelect={onSelectConversation}
          onNewConversation={onNewConversation}
          onDeleteConversation={history.onDeleteConversation}
          onClearAll={history.onClearAll}
          onBack={history.onClose}
        />
      ) : (
        <ConversacionChat
          chat={chat}
          currentConversationId={history.currentConversationId}
          isUploading={props.isUploading}
          esperaLarga={props.esperaLarga}
          draftRef={props.draftRef}
          onOpenLightbox={props.onOpenLightbox}
          onEscuchandoChange={props.onEscuchandoChange}
        />
      )}
    </div>
  );
}
