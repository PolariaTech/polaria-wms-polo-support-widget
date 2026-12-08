/**
 * fuentePolo.ts — Inter variable incluida en el bundle para Polo.
 *
 * Un @font-face dentro del shadow root no se registra, así que la fuente se
 * agrega con `document.fonts` una sola vez. Si falla, avisa con console.warn y
 * la siguiente llamada vuelve a intentarlo.
 */
import fuenteInter from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?inline';

let registrada = false;

function decodificar(dataUrl: string): ArrayBuffer {
  const binario = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const bytes = new Uint8Array(binario.length);
  for (let indice = 0; indice < binario.length; indice += 1) {
    bytes[indice] = binario.charCodeAt(indice);
  }
  return bytes.buffer as ArrayBuffer;
}

export async function registrarFuentePolo(): Promise<void> {
  if (registrada) return;
  try {
    const cara = new FontFace('Polo Inter', decodificar(fuenteInter), { weight: '100 900' });
    document.fonts.add(cara);
    registrada = true;
  } catch (error) {
    console.warn('[Polo] no se pudo registrar la fuente Inter; se usa la de la página', error);
  }
}
