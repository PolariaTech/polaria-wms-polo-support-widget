import { useState } from 'react';
import { esPolo } from '../lib/backendConfig';
import { msOcultar } from '../lib/movimiento';
import { usePresencia } from '../hooks/usePresencia';
import { useEscapeModal } from '../hooks/useEscapeModal';
import { ChatModalMarco } from './ChatModalMarco';
import { ChatModalCuerpo } from './ChatModalCuerpo';
import type { ChatModalProps } from './chatModalTipos';

export function ChatModal({ modal, history, chat, lightbox }: ChatModalProps) {
  const { animateIn, isFullscreen, onMinimize } = modal;
  const { isOpen: historyOpen, onClose: onCloseHistory } = history;
  const { isSending, media, draftRef, isWorking } = chat;
  const { src: lightboxSrc, onClose: onCloseLightbox } = lightbox;
  // Escucha del dictado (solo polo): el encabezado muestra «Escuchando» mientras dura.
  const [escuchando, setEscuchando] = useState(false);
  const polo = esPolo();
  // Subida y espera larga se deciden aquí, una sola vez; la espera es solo de polo.
  const isUploading = isSending && media.selected !== null;
  // La tarjeta de espera solo aparece con el evento `working` (procesos pesados que anuncia la API).
  const esperaLarga = polo && isSending && !isUploading && isWorking === true;
  // Con n8n el tiempo de salida es 0: lo que se ve no cambia. Con polo, el historial y el fondo siguen en pantalla mientras se encogen.
  const msSalida = polo ? msOcultar(true) : 0;
  const lateral = usePresencia(isFullscreen && historyOpen, msSalida);
  const fondo = usePresencia(polo ? isFullscreen && animateIn : isFullscreen, msSalida);

  useEscapeModal({ lightboxSrc, isFullscreen, historyOpen, onCloseLightbox, onCloseHistory, onMinimize });

  return (
    <ChatModalMarco polo={polo} isFullscreen={isFullscreen} animateIn={animateIn} fondo={fondo} lightbox={lightbox}>
      <ChatModalCuerpo
        modal={modal}
        history={history}
        chat={chat}
        lightbox={lightbox}
        polo={polo}
        lateral={lateral}
        isUploading={isUploading}
        esperaLarga={esperaLarga}
        escuchando={escuchando}
        draftRef={draftRef}
        onEscuchandoChange={setEscuchando}
      />
    </ChatModalMarco>
  );
}
