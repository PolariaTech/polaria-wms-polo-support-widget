/**
 * Elemento con el foco de verdad. `document.activeElement` devuelve el
 * anfitrión cuando el foco está dentro de un shadow root (el widget se monta
 * así en src/embed.tsx), así que se baja por cada `shadowRoot.activeElement`
 * hasta el elemento final.
 */
export function elementoConFoco(): HTMLElement | null {
  let actual = document.activeElement as HTMLElement | null;
  while (actual?.shadowRoot?.activeElement) {
    actual = actual.shadowRoot.activeElement as HTMLElement;
  }
  return actual;
}
