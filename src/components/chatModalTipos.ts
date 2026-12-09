import type { Conversation, Message, SelectedImage } from '../types';
import type { FooterMedia } from './InputFooter';

export interface ModalProps {
  animateIn: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onMinimize: () => void;
  onClose: () => void;
}

export interface HistoryProps {
  conversations: Conversation[];
  currentConversationId: string | null;
  onSelect: (conversacionId: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (conversacionId: string) => void;
  onClearAll: () => void;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
}

export interface ChatProps {
  visibleMessages: Message[];
  isSending: boolean;
  selectedImage: SelectedImage | null;
  onImageSelected: (image: SelectedImage) => void;
  onImageRemoved: () => void;
  onSend: (text: string) => void;
  media: FooterMedia;
  /** Borrador del campo; vive en App para sobrevivir a minimizar. */
  draftRef: { current: string };
  /** Texto de la respuesta que llega en streaming (solo la de la conversación visible). */
  replyInProgress?: { text: string } | null;
  /** True mientras la herramienta de Polo trabaja (evento `working`), antes o entre fragmentos de texto. */
  isWorking?: boolean;
}

export interface LightboxProps {
  src: string | null;
  onOpen: (src: string) => void;
  onClose: () => void;
}

export interface ChatModalProps {
  modal: ModalProps;
  history: HistoryProps;
  chat: ChatProps;
  lightbox: LightboxProps;
}
