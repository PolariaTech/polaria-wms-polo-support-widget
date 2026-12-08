import { useEffect } from 'react';

interface EscapeModalArgs {
  lightboxSrc: string | null;
  isFullscreen: boolean;
  historyOpen: boolean;
  onCloseLightbox: () => void;
  onCloseHistory: () => void;
  onMinimize: () => void;
}

/**
 * Un solo listener de Escape para todo lo que puede "cerrarse": el lightbox
 * tiene prioridad (es lo más "encima"), luego el historial en modo compacto.
 * En pantalla completa el historial es un sidebar persistente (con su
 * propio botón de colapsar), no un overlay — Escape no lo toca ahí, ni
 * minimiza una sesión fullscreen que el usuario abrió a propósito.
 */
export function useEscapeModal({
  lightboxSrc,
  isFullscreen,
  historyOpen,
  onCloseLightbox,
  onCloseHistory,
  onMinimize,
}: EscapeModalArgs): void {
  useEffect(() => {
    const handleKeyDown = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return;
      if (lightboxSrc) {
        onCloseLightbox();
        return;
      }
      if (isFullscreen) return;
      if (historyOpen) {
        onCloseHistory();
        return;
      }
      onMinimize();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [lightboxSrc, isFullscreen, historyOpen, onCloseLightbox, onCloseHistory, onMinimize]);
}
