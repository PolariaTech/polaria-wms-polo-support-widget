/**
 * useAutoGrowTextarea — ajusta la altura de un <textarea> a la de su
 * contenido (hasta el límite `max-h-[120px]` definido en Tailwind sobre el
 * propio elemento; de ahí en adelante el `overflow-y-auto` del textarea
 * empieza a scrollear). Portado de autoGrowMessageInput (js/ui.js).
 *
 * Se recalcula en dos casos: en cada cambio de `value` (incluye la limpieza
 * programática del campo al enviar un mensaje o reiniciar la conversación,
 * que en el DOM clásico no disparaba un evento `input`) y cuando cambia el
 * ANCHO del textarea (por ejemplo, al ensanchar la ventana después de montar
 * el campo en un ancho angosto, donde el texto ocupa más líneas). Los cambios
 * solo de alto se ignoran para no entrar en bucle con el propio ajuste.
 * Si el entorno no tiene ResizeObserver, solo se recalcula con `value`.
 */
import { useLayoutEffect, useRef } from 'react';

function ajustarAlturaAlContenido(elemento: HTMLTextAreaElement): void {
  elemento.style.height = 'auto';
  elemento.style.height = `${elemento.scrollHeight}px`;
}

export function useAutoGrowTextarea(value: string): React.RefObject<HTMLTextAreaElement | null> {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    const elemento = ref.current;
    if (!elemento) return;
    ajustarAlturaAlContenido(elemento);
  }, [value]);

  useLayoutEffect(() => {
    const elemento = ref.current;
    if (!elemento || typeof ResizeObserver === 'undefined') return;
    let anchoUltimo = elemento.offsetWidth;
    const observador = new ResizeObserver(() => {
      if (elemento.offsetWidth === anchoUltimo) return;
      anchoUltimo = elemento.offsetWidth;
      ajustarAlturaAlContenido(elemento);
    });
    observador.observe(elemento);
    return () => observador.disconnect();
  }, []);

  return ref;
}
