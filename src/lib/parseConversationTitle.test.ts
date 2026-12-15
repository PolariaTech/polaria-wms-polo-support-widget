import { describe, expect, it } from 'vitest';
import { withConversationTitle } from './parseCard';
import type { N8nReply } from './messagesApi';

const PLAIN_REPLY: N8nReply = { text: 'Listo.', isError: false };

describe('withConversationTitle', () => {
  it('copia el título tal cual y conserva text e isError', () => {
    const reply = withConversationTitle(PLAIN_REPLY, { conversationTitle: 'Solicitud POL-3' });
    expect(reply).toEqual({ text: 'Listo.', isError: false, conversationTitle: 'Solicitud POL-3' });
  });

  it('recorta los espacios de los extremos del título', () => {
    const reply = withConversationTitle(PLAIN_REPLY, { conversationTitle: '  Solicitud POL-3  ' });
    expect(reply.conversationTitle).toBe('Solicitud POL-3');
  });

  it('sin conversationTitle no agrega la clave', () => {
    const reply = withConversationTitle(PLAIN_REPLY, { response: 'Listo.' });
    expect(reply).toEqual(PLAIN_REPLY);
    expect('conversationTitle' in reply).toBe(false);
  });

  it('con un título en blanco no agrega la clave', () => {
    const reply = withConversationTitle(PLAIN_REPLY, { conversationTitle: '   ' });
    expect('conversationTitle' in reply).toBe(false);
  });

  it('con un título que es número u objeto no agrega la clave', () => {
    expect('conversationTitle' in withConversationTitle(PLAIN_REPLY, { conversationTitle: 42 })).toBe(false);
    expect(
      'conversationTitle' in withConversationTitle(PLAIN_REPLY, { conversationTitle: { texto: 'Solicitud POL-3' } }),
    ).toBe(false);
  });

  it('con conversationTitle null no agrega la clave', () => {
    const reply = withConversationTitle(PLAIN_REPLY, { conversationTitle: null });
    expect('conversationTitle' in reply).toBe(false);
  });

  it('no toma el título de un nivel anidado', () => {
    const reply = withConversationTitle(PLAIN_REPLY, { conversation: { conversationTitle: 'Solicitud POL-3' } });
    expect('conversationTitle' in reply).toBe(false);
  });

  it('si lo que llega no es un objeto, devuelve la respuesta sin la clave', () => {
    expect('conversationTitle' in withConversationTitle(PLAIN_REPLY, null)).toBe(false);
    expect('conversationTitle' in withConversationTitle(PLAIN_REPLY, 'Solicitud POL-3')).toBe(false);
  });

  it('recorta a 255 caracteres un título más largo', () => {
    const reply = withConversationTitle(PLAIN_REPLY, { conversationTitle: 'a'.repeat(300) });
    expect(reply.conversationTitle).toBe('a'.repeat(255));
  });

  it('deja intacto un título de exactamente 255 caracteres', () => {
    const reply = withConversationTitle(PLAIN_REPLY, { conversationTitle: 'a'.repeat(255) });
    expect(reply.conversationTitle).toBe('a'.repeat(255));
  });
});
