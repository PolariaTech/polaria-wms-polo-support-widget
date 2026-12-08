import { describe, expect, it } from 'vitest';
import type { Message, MessageType } from '../types';
import { t } from '../i18n';
import {
  captionForType,
  isMediaKey,
  isMessageType,
  isPlaceholderTitle,
  shouldSyncRemote,
  titleForMediaType,
} from './messageMedia';

const CLAVE_VIDEO = 'media/u1/c1/6a3d0c3e-1f1e-4d3b-8f0a-0f6a5d9b7e02.mp4';

function mensaje(type: MessageType, content: string, caption?: string): Message {
  return {
    role: 'user',
    type,
    content,
    timestamp: 1,
    ...(caption === undefined ? {} : { caption }),
  };
}

describe('messageMedia — reglas de mensajes de media: pies y clave', () => {
  it('[W-HIS-11] captionForType conserva el pie de video sin espacios sobrantes', () => {
    expect(captionForType('video', '  pie ')).toBe('pie');
  });

  it('captionForType devuelve undefined para video sin pie', () => {
    expect(captionForType('video', undefined)).toBeUndefined();
  });

  it('captionForType devuelve undefined para imagen con pie solo de espacios', () => {
    expect(captionForType('image', '   ')).toBeUndefined();
  });

  it('captionForType no asigna pie a un mensaje de texto', () => {
    expect(captionForType('text', 'x')).toBeUndefined();
  });

  it('captionForType conserva un pie largo sin recortarlo', () => {
    const pieLargo = 'x'.repeat(500);
    expect(captionForType('image', pieLargo)).toBe(pieLargo);
  });

  it('[W-HIS-13] isMediaKey reconoce una clave de S3 bajo media/', () => {
    expect(isMediaKey(CLAVE_VIDEO)).toBe(true);
    expect(isMediaKey('https://res.cloudinary.com/demo/image/upload/v1/a.jpg')).toBe(false);
    expect(isMediaKey('data:image/png;base64,AAAA')).toBe(false);
    expect(isMediaKey('')).toBe(false);
  });
});

describe('messageMedia — reglas de mensajes de media: sincronización de envío', () => {
  it('[W-HIS-07] shouldSyncRemote descarta imagen en data URL (CONTROL)', () => {
    expect(shouldSyncRemote(mensaje('image', 'data:image/png;base64,AAAA'))).toBe(false);
  });

  it('[W-HIS-07] shouldSyncRemote descarta imagen con blob URL', () => {
    expect(shouldSyncRemote(mensaje('image', 'blob:http://localhost/x'))).toBe(false);
  });

  it('[W-HIS-07] shouldSyncRemote descarta video con blob URL', () => {
    expect(shouldSyncRemote(mensaje('video', 'blob:http://localhost/x'))).toBe(false);
  });

  it('[W-HIS-07] shouldSyncRemote envía video con clave y pie', () => {
    expect(shouldSyncRemote(mensaje('video', 'media/u1/c1/x.mp4', 'mira'))).toBe(true);
  });

  it('[W-HIS-07] shouldSyncRemote envía video con clave aunque no tenga pie', () => {
    expect(shouldSyncRemote(mensaje('video', 'media/u1/c1/x.mp4'))).toBe(true);
  });

  it('[W-HIS-07] shouldSyncRemote envía texto normal (CONTROL)', () => {
    expect(shouldSyncRemote(mensaje('text', 'hola'))).toBe(true);
  });

  it('[W-HIS-07] shouldSyncRemote envía texto que empieza por data: (CONTROL solo tipos de media)', () => {
    expect(shouldSyncRemote(mensaje('text', 'data:texto que escribió la persona'))).toBe(true);
  });

  it('[W-HIS-07] shouldSyncRemote descarta imagen sin contenido ni pie (CONTROL)', () => {
    expect(shouldSyncRemote(mensaje('image', ''))).toBe(false);
  });

  it('[W-HIS-07] shouldSyncRemote descarta texto con solo espacios (CONTROL)', () => {
    expect(shouldSyncRemote(mensaje('text', '   ', undefined))).toBe(false);
  });
});

describe('messageMedia — reglas de mensajes de media: tipos y marcadores', () => {
  it('[W-HIS-06] isMessageType acepta text, image y video', () => {
    expect(isMessageType('video')).toBe(true);
    expect(isMessageType('text')).toBe(true);
    expect(isMessageType('image')).toBe(true);
  });

  it('[W-HIS-06] isMessageType rechaza audio, tipos desconocidos y ausentes', () => {
    expect(isMessageType('audio')).toBe(false);
    expect(isMessageType('gif')).toBe(false);
    expect(isMessageType(undefined)).toBe(false);
  });

  it('[W-HIS-08] titleForMediaType da el marcador de imagen (CONTROL)', () => {
    expect(titleForMediaType('image')).toBe(t('storageImageTitle'));
  });

  it('[W-HIS-08] titleForMediaType da el marcador de video', () => {
    expect(titleForMediaType('video')).toBe(t('storageVideoTitle'));
  });

  it('[W-HIS-08] isPlaceholderTitle reconoce los dos marcadores de media', () => {
    expect(isPlaceholderTitle(t('storageImageTitle'))).toBe(true);
    expect(isPlaceholderTitle(t('storageVideoTitle'))).toBe(true);
  });

  it('[W-HIS-08] isPlaceholderTitle no toma un título escrito por la persona ni null', () => {
    expect(isPlaceholderTitle('hola')).toBe(false);
    expect(isPlaceholderTitle(null)).toBe(false);
  });
});
