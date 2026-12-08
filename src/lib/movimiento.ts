/** Duraciones del movimiento del widget. n8n conserva sus 200 ms; Polo usa la curva de la maqueta «Seda». */
export const MS_SEDA = 450;
export const MS_OCULTAR_N8N = 200;

/** Con «reducir movimiento» activo en el sistema, Polo no anima. */
export function sinMovimiento(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
}

/** Tiempo que el widget espera antes de desmontar al ocultarse. */
export function msOcultar(polo: boolean): number {
  if (!polo) return MS_OCULTAR_N8N;
  return sinMovimiento() ? 0 : MS_SEDA;
}
