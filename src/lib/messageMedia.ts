/**
 * messageMedia.ts — Reglas de los mensajes de media (texto, imagen y video):
 * tipos válidos, claves de S3, pie, títulos marcador y filtro de sincronización remota.
 */
import type { Message, MessageType } from '../types';
import { t } from '../i18n';

export function isMessageType(value: unknown): value is MessageType {
  return value === 'text' || value === 'image' || value === 'video';
}

/** Una clave de archivo en S3 empieza por `media/`; una URL o un data URL no. */
export function isMediaKey(content: string): boolean {
  return content.startsWith('media/');
}

/** El pie de un mensaje de media (vacío se trata como ausente); el texto no lleva pie. */
export function captionForType(
  type: MessageType,
  titleOverride: string | undefined,
): string | undefined {
  if (type === 'text') return undefined;
  return titleOverride?.trim() || undefined;
}

/** Título marcador de la conversación cuando el primer mensaje es de media. */
export function titleForMediaType(type: MessageType): string | null {
  if (type === 'image') return t('storageImageTitle');
  if (type === 'video') return t('storageVideoTitle');
  return null;
}

export function isPlaceholderTitle(title: string | null | undefined): boolean {
  const limpio = title?.trim();
  if (!limpio) return false;
  return [t('storageImageTitle'), t('storageVideoTitle')].includes(limpio);
}

/** Solo se sincroniza lo que tiene contenido o pie; los blobs y data URLs de media no salen. */
export function shouldSyncRemote(message: Message): boolean {
  if (
    message.type !== 'text' &&
    (message.content.startsWith('data:') || message.content.startsWith('blob:'))
  ) {
    return false;
  }
  return Boolean(message.content?.trim() || message.caption?.trim());
}
