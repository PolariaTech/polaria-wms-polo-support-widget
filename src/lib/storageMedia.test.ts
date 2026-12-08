import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addMessage,
  CONVERSATIONS_STORAGE_KEY,
  createConversation,
  deriveConversationTitle,
  loadConversations,
  titleFromUserMessage,
} from './storage';
import type { Conversation } from '../types';
import { t } from '../i18n';

const KEY_VIDEO = 'media/u1/c1/6a3d0c3e-1f1e-4d3b-8f0a-0f6a5d9b7e02.mp4';
const KEY_VIDEO_2 = 'media/u1/c1/f2c4a7d1-3b8e-4c5a-9d6e-1a2b3c4d5e03.mp4';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('storage — títulos y mensajes de media: títulos', () => {
  it('[W-HIS-09] titleFromUserMessage pone el marcador de video si no hay pie', () => {
    expect(titleFromUserMessage('video', KEY_VIDEO)).toBe(t('storageVideoTitle'));
  });

  it('[W-HIS-09] titleFromUserMessage usa el pie como título de video', () => {
    expect(titleFromUserMessage('video', KEY_VIDEO, 'revisa esto')).toBe('revisa esto');
  });

  it('titleFromUserMessage pone el marcador de imagen (CONTROL)', () => {
    expect(titleFromUserMessage('image', 'https://cdn.example.com/a.png')).toBe(
      t('storageImageTitle'),
    );
  });

  it('titleFromUserMessage usa el texto del usuario (CONTROL)', () => {
    expect(titleFromUserMessage('text', 'hola')).toBe('hola');
  });

  it('[W-HIS-12] deriveConversationTitle nunca muestra la clave del video', () => {
    const conv: Conversation = {
      id: 'conv-video',
      title: null,
      createdAt: 1,
      updatedAt: 1,
      messages: [{ role: 'user', type: 'video', content: KEY_VIDEO, timestamp: 1 }],
    };
    const titulo = deriveConversationTitle(conv);
    expect(titulo).toBe(t('storageVideoTitle'));
    expect(titulo).not.toBe(KEY_VIDEO);
  });
});

describe('storage — títulos y mensajes de media: mensajes de video y título', () => {
  it('[W-HIS-14] el primer mensaje de video sin pie titula con el marcador y no guarda pie', () => {
    const conv = createConversation();
    const result = addMessage([conv], conv.id, 'user', 'video', KEY_VIDEO, 1000);
    expect(result[0]?.title).toBe(t('storageVideoTitle'));
    expect(result[0]?.messages[0]?.content).toBe(KEY_VIDEO);
    expect(result[0]?.messages[0]).not.toHaveProperty('caption');
  });

  it('[W-HIS-14] el primer mensaje de video con pie titula con el pie y lo guarda como caption', () => {
    const conv = createConversation();
    const result = addMessage([conv], conv.id, 'user', 'video', KEY_VIDEO, 1000, 'revisa esto');
    expect(result[0]?.title).toBe('revisa esto');
    expect(result[0]?.messages[0]?.caption).toBe('revisa esto');
  });

  it('[W-HIS-15] un texto posterior reemplaza el marcador de video del título', () => {
    const conv = createConversation();
    const conVideo = addMessage([conv], conv.id, 'user', 'video', KEY_VIDEO, 1000);
    const conTexto = addMessage(conVideo, conv.id, 'user', 'text', 'hola', 2000);
    expect(conTexto[0]?.title).toBe('hola');
  });

  it('[W-HIS-15] un texto posterior no reemplaza un título escrito por la persona (CONTROL)', () => {
    const conv: Conversation = { ...createConversation(), title: 'Reporte de recibo' };
    const conTexto = addMessage([conv], conv.id, 'user', 'text', 'hola', 2000);
    expect(conTexto[0]?.title).toBe('Reporte de recibo');
  });
});

describe('storage — títulos y mensajes de media: carga de conversaciones', () => {
  it('[W-HIS-06] loadConversations devuelve los mensajes de dos videos con su tipo', () => {
    const conv: Conversation = {
      id: 'conv-medios',
      title: null,
      createdAt: 1,
      updatedAt: 2,
      messages: [
        { role: 'user', type: 'video', content: KEY_VIDEO, timestamp: 1 },
        { role: 'user', type: 'video', content: KEY_VIDEO_2, timestamp: 2 },
      ],
    };
    localStorage.setItem(
      CONVERSATIONS_STORAGE_KEY,
      JSON.stringify({ schemaVersion: 1, conversations: [conv] }),
    );
    const cargadas = loadConversations();
    expect(cargadas).toHaveLength(1);
    expect(cargadas[0]?.messages.map((mensaje) => mensaje.type)).toEqual(['video', 'video']);
    expect(cargadas[0]?.messages.map((mensaje) => mensaje.content)).toEqual([KEY_VIDEO, KEY_VIDEO_2]);
  });

  it('loadConversations descarta la conversación con un tipo de mensaje desconocido y avisa', () => {
    const avisos = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const conv = {
      id: 'conv-gif',
      title: null,
      createdAt: 1,
      updatedAt: 2,
      messages: [{ role: 'user', type: 'gif', content: 'x', timestamp: 1 }],
    };
    localStorage.setItem(
      CONVERSATIONS_STORAGE_KEY,
      JSON.stringify({ schemaVersion: 1, conversations: [conv] }),
    );
    expect(loadConversations()).toEqual([]);
    expect(avisos).toHaveBeenCalled();
  });
});
