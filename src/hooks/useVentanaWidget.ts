import { useCallback, useEffect, useRef, useState } from 'react';
import { esPolo } from '../lib/backendConfig';
import { msOcultar } from '../lib/movimiento';
import { obtenerEstadoAlertas, quitarAviso, responderDialogo } from '../lib/poloAlerts';

/** Al cerrar o minimizar, una confirmación pendiente se resuelve en false y el aviso de archivo se quita. */
function limpiarAlertasAlOcultar(): void {
  if (obtenerEstadoAlertas().dialogo?.tipo === 'confirmar') responderDialogo(false);
  quitarAviso();
}

/** Estado de la ventana del widget: abierta, animación de entrada, pantalla completa, historial y respuesta no vista. */
export function useVentanaWidget(isSending: boolean) {
  const [isOpen, setIsOpen] = useState(false);
  const [animateIn, setAnimateIn] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);
  const wasSendingRef = useRef(false);

  useEffect(() => {
    if (wasSendingRef.current && !isSending && !isOpen) {
      setHasUnread(true);
    }
    wasSendingRef.current = isSending;
  }, [isSending, isOpen]);

  const openChat = useCallback(() => {
    setIsOpen(true);
    setHasUnread(false);
    requestAnimationFrame(() => requestAnimationFrame(() => setAnimateIn(true)));
  }, []);

  const hideChat = useCallback((afterClose?: () => void) => {
    limpiarAlertasAlOcultar();
    setAnimateIn(false);
    window.setTimeout(() => {
      setIsOpen(false);
      afterClose?.();
    }, msOcultar(esPolo()));
  }, []);

  const minimizeChat = useCallback(() => hideChat(), [hideChat]);

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((anterior) => {
      const siguiente = !anterior;
      setHistoryOpen(siguiente);
      return siguiente;
    });
  }, []);

  const toggleHistory = useCallback(() => setHistoryOpen((abierto) => !abierto), []);
  const closeHistory = useCallback(() => setHistoryOpen(false), []);

  return {
    isOpen, animateIn, isFullscreen, historyOpen, hasUnread, setIsFullscreen, setHistoryOpen,
    openChat, hideChat, minimizeChat, toggleFullscreen, toggleHistory, closeHistory,
  };
}
