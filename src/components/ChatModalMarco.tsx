import type { ReactNode } from 'react';
import { PoloAvatar } from './PoloAvatar';
import { PoloDialog } from './PoloDialog';
import { ImageLightbox } from './ImageLightbox';
import { claseEstadoVentana, claseFondo, claseMarco, tamanoVentana } from './chatModalEstilos';
import type { LightboxProps } from './chatModalTipos';

interface ChatModalMarcoProps {
  polo: boolean;
  isFullscreen: boolean;
  animateIn: boolean;
  fondo: { montado: boolean; saliendo: boolean };
  lightbox: LightboxProps;
  children: ReactNode;
}

/** Marco del modal: fondo oscuro, #chat-modal y #modal-container con su borde. Con polo, el isotipo, su diálogo y el visor de imágenes van dentro. */
export function ChatModalMarco({ polo, isFullscreen, animateIn, fondo, lightbox, children }: ChatModalMarcoProps) {
  const clasePolo = polo ? 'polo' : '';
  // Con polo, el borde del marco es tenue (polo.css); con n8n, el turquesa de siempre.
  const claseBorde = polo ? 'polo-borde' : 'border-[rgba(0,229,204,0.18)] rounded-[22px] shadow-[0px_8px_48px_0px_rgba(0,0,0,0.6)]';

  return (
    <>
      {fondo.montado && <div className={claseFondo(polo, fondo.saliendo)} aria-hidden="true" />}
      <div id="chat-modal" className={claseMarco(polo, isFullscreen, animateIn)}>
        <div
          id="modal-container"
          role="dialog"
          aria-modal="true"
          aria-labelledby="chat-dialog-title"
          className={`rounded-[22px] overflow-hidden shadow-2xl transform relative ${claseEstadoVentana(polo, animateIn)} ${isFullscreen ? 'is-fullscreen' : ''} ${clasePolo}`}
          style={{
            ...tamanoVentana(polo, isFullscreen, animateIn),
            // Con polo el fondo va en polo.css (poloVentana.css): aquí no se pone en línea.
            backgroundImage: polo ? undefined : 'linear-gradient(159.676deg, rgba(4,14,20,0.97) 8.4861%, rgba(2,6,9,0.98) 91.514%)',
          }}
        >
          <div className={`absolute border ${claseBorde} inset-0 pointer-events-none`} />

          {children}

          {polo && (
            <span className="polo-isotipo-morfo" aria-hidden="true">
              <PoloAvatar tamano={60} />
            </span>
          )}
          {polo && <PoloDialog />}

          <ImageLightbox src={lightbox.src} onClose={lightbox.onClose} />
        </div>
      </div>
    </>
  );
}
