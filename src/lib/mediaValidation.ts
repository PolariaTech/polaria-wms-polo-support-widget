/**
 * mediaValidation.ts — Validación de imagen y video al adjuntar un
 * archivo: formato por bytes, tamaño por tipo y duración máxima.
 *
 * Igual que fileSignature.ts, es validación de UX en el cliente: la regla real
 * la aplica la API al firmar la subida.
 */
import { readFileSignature, sniffImageMimeType } from './fileSignature';

export type MediaKind = 'image' | 'video';

export interface MediaType {
  contentType: string;
  tipo: MediaKind;
}

export type MediaProblem = 'type' | 'too-large' | 'too-long';

export const MEDIA_LIMITS = {
  image: 5 * 1024 * 1024,
  video: 300 * 1024 * 1024,
  maxSeconds: 185,
};

/** Tiempo máximo para leer la duración; si se agota, el archivo pasa igual (no bloquea la selección). */
export const METADATA_TIMEOUT_MS = 10000;

const SIGNATURE_LENGTH = 12;
const QUICKTIME_ATOMS = ['moov', 'wide', 'free', 'mdat'];

/** Texto ASCII de `largo` bytes desde `inicio`. */
function textoEn(bytes: Uint8Array, inicio: number, largo: number): string {
  return String.fromCharCode(...bytes.subarray(inicio, inicio + largo));
}

/** Un ftyp de marca M4A no es video permitido: `null`. */
function sniffFtyp(marca: string): MediaType | null {
  if (marca === 'M4A ') return null;
  if (marca === 'qt  ') return { contentType: 'video/quicktime', tipo: 'video' };
  return { contentType: 'video/mp4', tipo: 'video' };
}

/** Identifica el formato real por los primeros 12 bytes. `null` si no es imagen ni video permitido. */
export function sniffMedia(bytes: Uint8Array): MediaType | null {
  if (bytes.length < SIGNATURE_LENGTH) return null;
  const imagen = sniffImageMimeType(bytes);
  if (imagen !== null) return { contentType: imagen, tipo: 'image' };
  const cuatroBytes = textoEn(bytes, 4, 4);
  if (cuatroBytes === 'ftyp') return sniffFtyp(textoEn(bytes, 8, 4));
  if (QUICKTIME_ATOMS.includes(cuatroBytes)) return { contentType: 'video/quicktime', tipo: 'video' };
  return null;
}

export function checkMediaSize(sizeBytes: number, tipo: MediaKind): MediaProblem | null {
  if (!Number.isInteger(sizeBytes) || sizeBytes < 1) return 'type';
  if (sizeBytes > MEDIA_LIMITS[tipo]) return 'too-large';
  return null;
}

export function checkMediaDuration(seconds: number | null): MediaProblem | null {
  if (seconds === null) return null;
  return seconds > MEDIA_LIMITS.maxSeconds ? 'too-long' : null;
}

/**
 * Lee la duración de un video cargando solo sus metadatos. Resuelve
 * null si falla, si la duración no es finita, o si pasan METADATA_TIMEOUT_MS.
 * Siempre revoca la URL temporal y quita listeners y temporizador.
 */
export function readMediaDuration(
  file: Blob,
  createElement: () => HTMLMediaElement = () => document.createElement('video'),
): Promise<number | null> {
  return new Promise((resolve) => {
    const elemento = createElement();
    const url = URL.createObjectURL(file);
    let temporizador: ReturnType<typeof setTimeout> | null = null;

    const terminar = (duracion: number | null): void => {
      elemento.removeEventListener('loadedmetadata', alCargar);
      elemento.removeEventListener('error', alFallar);
      if (temporizador !== null) clearTimeout(temporizador);
      URL.revokeObjectURL(url);
      resolve(duracion);
    };
    const alCargar = (): void => {
      const duracion = elemento.duration;
      terminar(Number.isFinite(duracion) && duracion >= 0 ? duracion : null);
    };
    const alFallar = (): void => terminar(null);

    elemento.addEventListener('loadedmetadata', alCargar);
    elemento.addEventListener('error', alFallar);
    temporizador = setTimeout(() => terminar(null), METADATA_TIMEOUT_MS);
    elemento.preload = 'metadata';
    elemento.src = url;
  });
}

export async function inspectMediaFile(
  file: File,
): Promise<{ ok: true; media: MediaType; durationSeconds: number | null } | { ok: false; problem: MediaProblem }> {
  const media = sniffMedia(await readFileSignature(file));
  if (media === null) return { ok: false, problem: 'type' };

  const sizeProblem = checkMediaSize(file.size, media.tipo);
  if (sizeProblem !== null) return { ok: false, problem: sizeProblem };
  if (media.tipo === 'image') return { ok: true, media, durationSeconds: null };

  const durationSeconds = await readMediaDuration(file);
  if (checkMediaDuration(durationSeconds) === 'too-long') return { ok: false, problem: 'too-long' };
  return { ok: true, media, durationSeconds };
}
