import { describe, expect, it } from 'vitest';
import { applyConversationTitle } from './conversationTitle';
import type { Conversation } from '../types';

function buildConversation(conversationId: string, title: string | null): Conversation {
  return { id: conversationId, title, createdAt: 1, updatedAt: 1, messages: [] };
}

describe('applyConversationTitle', () => {
  it('cambia el título de la conversación pedida y deja las demás iguales', () => {
    const otherConversation = buildConversation('conv_a', null);
    const requestedConversation = buildConversation('conv_b', 'Título anterior');
    const result = applyConversationTitle(
      [otherConversation, requestedConversation],
      'conv_b',
      'Consulta de solicitudes',
    );
    expect(result).toEqual([otherConversation, { ...requestedConversation, title: 'Consulta de solicitudes' }]);
    expect(result[0]).toBe(otherConversation);
  });

  it('devuelve la misma referencia de lista cuando el id no existe', () => {
    const conversations = [buildConversation('conv_a', null)];
    expect(applyConversationTitle(conversations, 'conv_inexistente', 'Nueva solicitud')).toBe(conversations);
  });
});
