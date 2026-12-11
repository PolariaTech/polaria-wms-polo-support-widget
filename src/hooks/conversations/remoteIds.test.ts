import { describe, expect, it } from 'vitest';
import type { Conversation, Message } from '../../types';
import { adoptServerConversation, isRemoteConversationId } from './remoteIds';

const REMOTE_UUID = '0053d141-8a76-4ae5-9c12-01135a1b2c3d';

const localMessageA: Message = {
  role: 'user',
  type: 'text',
  content: 'Mensaje local A',
  timestamp: 1,
};
const localMessageB: Message = {
  role: 'ai',
  type: 'text',
  content: 'Mensaje local B',
  timestamp: 2,
};

const conversationA: Conversation = {
  id: 'conv_1',
  title: 'Mi título',
  createdAt: 1,
  updatedAt: 1,
  messages: [localMessageA],
};
const conversationB: Conversation = {
  id: 'conv_2',
  title: null,
  createdAt: 2,
  updatedAt: 2,
  messages: [localMessageB],
};

const serverConversation: Conversation = {
  id: REMOTE_UUID,
  title: 'Del servidor',
  createdAt: 3,
  updatedAt: 3,
  messages: [],
};

describe('isRemoteConversationId', () => {
  it('acepta un UUID remoto válido', () => {
    expect(isRemoteConversationId(REMOTE_UUID)).toBe(true);
  });

  it('rechaza un id local conv_* y una cadena vacía', () => {
    expect(isRemoteConversationId('conv_123')).toBe(false);
    expect(isRemoteConversationId('')).toBe(false);
  });
});

describe('adoptServerConversation', () => {
  it('reemplaza solo las conversaciones que cumplen el predicado y conserva mensajes y título locales', () => {
    const result = adoptServerConversation(
      [conversationA, conversationB],
      (conversationId) => conversationId === 'conv_1',
      serverConversation,
    );

    expect(result).toHaveLength(2);
    expect(result[0].id).toBe(REMOTE_UUID);
    expect(result[0].messages).toEqual([localMessageA]);
    expect(result[0].title).toBe('Mi título');
    expect(result[1]).toBe(conversationB);
  });

  it('usa el título del servidor cuando el título local es null', () => {
    const result = adoptServerConversation(
      [conversationA, conversationB],
      (conversationId) => conversationId === 'conv_2',
      serverConversation,
    );

    expect(result[1].id).toBe(REMOTE_UUID);
    expect(result[1].messages).toEqual([localMessageB]);
    expect(result[1].title).toBe('Del servidor');
    expect(result[0]).toBe(conversationA);
  });

  it('deja la lista igual en contenido si ninguna conversación cumple el predicado', () => {
    const result = adoptServerConversation(
      [conversationA, conversationB],
      () => false,
      serverConversation,
    );

    expect(result).toHaveLength(2);
    expect(result).toEqual([conversationA, conversationB]);
  });
});
