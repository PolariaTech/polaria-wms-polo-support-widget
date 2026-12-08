import { useCallback, useEffect, useRef, type RefObject } from 'react';

/** Distancia en px al final que aún cuenta como «al final». */
const MARGEN_AL_FINAL_PX = 24;

/**
 * Sigue al final de la lista aunque los mensajes ganen altura después de
 * llegar: las imágenes y los vídeos crecen cuando cargan (URL firmada, bytes,
 * metadatos). Un ResizeObserver vuelve a bajar al final mientras la persona
 * no se haya alejado; si se alejó, no la mueve.
 */
export function useSeguirAlFinal(activo: boolean): {
  scrollerRef: RefObject<HTMLDivElement | null>;
  columnaRef: RefObject<HTMLDivElement | null>;
  alDesplazar: () => void;
  irAlFinal: () => void;
} {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const columnaRef = useRef<HTMLDivElement | null>(null);
  const estabaAlFinal = useRef(true);
  const alturaConocida = useRef(0);

  const irAlFinal = useCallback(() => {
    estabaAlFinal.current = true;
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollTop = scroller.scrollHeight;
    alturaConocida.current = scroller.scrollHeight;
  }, []);

  const alDesplazar = useCallback(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const alturaActual = scroller.scrollHeight;
    if (alturaActual - scroller.scrollTop - scroller.clientHeight <= MARGEN_AL_FINAL_PX) {
      estabaAlFinal.current = true;
    } else if (alturaActual === alturaConocida.current) {
      // Si el alto cambió, este scroll no lo causó la persona: lo entrega el navegador
      // cuando imágenes o vídeos cambian el alto, así que no se toma como alejamiento.
      estabaAlFinal.current = false;
    }
    alturaConocida.current = alturaActual;
  }, []);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const columna = columnaRef.current;
    if (!activo || !scroller || !columna || typeof ResizeObserver === 'undefined') return;
    const observador = new ResizeObserver(() => {
      alturaConocida.current = scroller.scrollHeight;
      if (estabaAlFinal.current) scroller.scrollTop = scroller.scrollHeight;
    });
    observador.observe(columna);
    observador.observe(scroller);
    return () => observador.disconnect();
  }, [activo]);

  return { scrollerRef, columnaRef, alDesplazar, irAlFinal };
}
