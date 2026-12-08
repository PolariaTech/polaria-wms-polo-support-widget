import { tamanoCompacto } from '../config';

/** Clases del marco #chat-modal. Con polo se anima su posición (polo-marco, poloMovimiento.css). */
export function claseMarco(polo: boolean, isFullscreen: boolean, animateIn: boolean): string {
  if (!polo) return `fixed z-50 ${isFullscreen ? 'inset-4' : 'bottom-6 right-6'}`;
  const enPantallaCompleta = isFullscreen && animateIn;
  return `fixed z-50 polo-marco ${enPantallaCompleta ? 'bottom-[14px] right-[14px]' : 'bottom-6 right-6'}`;
}

/** Clases de estado de #modal-container. Con polo no hay escala ni opacidad: el movimiento va en poloMovimiento.css. */
export function claseEstadoVentana(polo: boolean, animateIn: boolean): string {
  if (polo) return animateIn ? '' : 'polo-como-boton';
  return animateIn ? 'scale-100 opacity-100' : 'scale-95 opacity-0';
}

/** Tamaño en línea de #modal-container. Con polo y cerrado, la ventana es el botón flotante de 60 px. */
export function tamanoVentana(polo: boolean, isFullscreen: boolean, animateIn: boolean): { width: string; height: string } {
  if (!polo) return isFullscreen ? { width: '100%', height: '100%' } : tamanoCompacto(false);
  if (!animateIn) return { width: '60px', height: '60px' };
  if (isFullscreen) return { width: 'calc(100vw - 28px)', height: 'calc(100vh - 28px)' };
  return tamanoCompacto(true);
}

/** Fondo oscuro de pantalla completa. Con polo se desvanece (polo-fondo); con n8n no cambia. */
export function claseFondo(polo: boolean, saliendo: boolean): string {
  if (!polo) return 'fixed inset-0 z-40 bg-black/60';
  return saliendo ? 'fixed inset-0 z-40 bg-black/60 polo-fondo polo-fondo-saliendo' : 'fixed inset-0 z-40 bg-black/60 polo-fondo';
}

/** Raíz del contenido. Con polo va siempre en fila: el historial lateral y la columna de chat comparten el ancho. */
export function claseRaiz(polo: boolean, isFullscreen: boolean): string {
  if (polo) return 'h-full w-full relative z-10 flex flex-row polo-contenido';
  return `h-full w-full relative z-10 flex ${isFullscreen ? 'flex-row' : 'flex-col'}`;
}
