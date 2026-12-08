/**
 * selectedMedia.ts — Archivo elegido para enviar (imagen o video) y su
 * validación al elegirlo. Es validación de UX en el cliente; la regla real la
 * aplica la API al firmar la subida.
 */
import type { SelectedMedia } from '../types';
import { readFileSignature } from './fileSignature';
import {
  MEDIA_LIMITS,
  inspectMediaFile,
  sniffMedia,
  type MediaKind,
  type MediaType,
} from './mediaValidation';

type RejectionReason = 'type' | 'mismatch' | 'too-large' | 'too-long';

export interface MediaRejection {
  reason: RejectionReason;
  fileName: string;
  sizeBytes: number;
  maxBytes: number | null;
}

export type PickResult = { ok: true; media: SelectedMedia } | { ok: false; rejection: MediaRejection };

const MIB = 1048576;

/** Tipos que el usuario declaró de forma reconocida: si fallan por contenido, es «no se puede leer». */
const TIPOS_RECONOCIDOS = new Set(['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']);

function rechazo(reason: RejectionReason, file: File, maxBytes: number | null): PickResult {
  return { ok: false, rejection: { reason, fileName: file.name, sizeBytes: file.size, maxBytes } };
}

function crearMedia(file: File, type: MediaType): SelectedMedia {
  return {
    file,
    tipo: type.tipo,
    contentType: type.contentType,
    name: file.name,
    previewUrl: URL.createObjectURL(file),
  };
}

function motivoDeTipo(file: File): RejectionReason {
  return TIPOS_RECONOCIDOS.has(file.type) ? 'mismatch' : 'type';
}

/** Tipo real por bytes, para saber qué máximo aplicar. */
async function tipoReal(file: File): Promise<MediaKind | null> {
  const sniffed = sniffMedia(await readFileSignature(file));
  return sniffed === null ? null : sniffed.tipo;
}

async function rechazoPorTamano(file: File): Promise<PickResult> {
  const tipo = await tipoReal(file);
  return rechazo('too-large', file, tipo === null ? null : MEDIA_LIMITS[tipo]);
}

export async function pickMediaFile(file: File): Promise<PickResult> {
  const resultado = await inspectMediaFile(file);
  if (resultado.ok) return { ok: true, media: crearMedia(file, resultado.media) };
  if (resultado.problem === 'too-large') return rechazoPorTamano(file);
  if (resultado.problem === 'too-long') return rechazo('too-long', file, null);
  return rechazo(motivoDeTipo(file), file, null);
}

/** Libera la vista previa; durante la subida la burbuja usa esa URL, así que no se revoca. */
export function releaseSelectedMedia(media: SelectedMedia | null, isSending: boolean): void {
  if (media === null || isSending) return;
  URL.revokeObjectURL(media.previewUrl);
}

export function formatFileSize(bytes: number): string {
  if (bytes < MIB) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / MIB).toFixed(1)} MB`;
}
