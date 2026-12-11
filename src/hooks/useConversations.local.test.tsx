import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CONVERSATIONS_STORAGE_KEY,
  getConversationRepository,
  isRemoteConversationMode,
  saveConversations,
} from '../lib/storage';
import {
  conversacionDelServidor,
  crearRepositorioFalso,
  renderUseConversations,
  type ViewUseConversations,
} from './useConversations.testkit';

vi.mock('../lib/storage', async () => {
  const actual = await vi.importActual<typeof import('../lib/storage')>('../lib/storage');
  return {
    ...actual,
    isRemoteConversationMode: vi.fn(() => false),
    getConversationRepository: vi.fn(),
  };
});

const TITULO_PRUEBA = 'Solicitud POL-3';

let view: ViewUseConversations | null = null;
let repo = crearRepositorioFalso();

function montar(): ViewUseConversations {
  view = renderUseConversations();
  return view;
}

beforeEach(() => {
  localStorage.clear();
  repo = crearRepositorioFalso();
  vi.mocked(isRemoteConversationMode).mockReturnValue(false);
  vi.mocked(getConversationRepository).mockReturnValue(repo);
});

afterEach(() => {
  view?.unmount();
  view = null;
  localStorage.clear();
});

describe('useConversations — modo local', () => {
  it('ensureConversation crea una conversación, la deja como actual y una segunda llamada devuelve el mismo id', () => {
    const vista = montar();
    let primerId = '';
    let segundoId = '';
    act(() => {
      primerId = vista.latest().ensureConversation();
    });
    act(() => {
      segundoId = vista.latest().ensureConversation();
    });
    expect(primerId.startsWith('conv_')).toBe(true);
    expect(segundoId).toBe(primerId);
    expect(vista.latest().currentConversationId).toBe(primerId);
    expect(vista.latest().conversations).toHaveLength(1);
  });

  it('addMessage agrega el mensaje a la conversación y visibleMessages lo muestra', () => {
    const vista = montar();
    act(() => {
      const conversationId = vista.latest().ensureConversation();
      vista.latest().addMessage(conversationId, 'user', 'text', 'hola');
    });
    expect(vista.latest().visibleMessages).toHaveLength(1);
    expect(vista.latest().visibleMessages[0]).toMatchObject({
      role: 'user',
      type: 'text',
      content: 'hola',
    });
  });

  it('setConversationTitle cambia el title de la conversación', () => {
    const vista = montar();
    act(() => {
      const conversationId = vista.latest().ensureConversation();
      vista.latest().setConversationTitle(conversationId, TITULO_PRUEBA);
    });
    expect(vista.latest().conversations[0]?.title).toBe(TITULO_PRUEBA);
  });

  it('deleteConversation sobre la conversación actual la quita y deja currentConversationId en null', () => {
    const vista = montar();
    let conversationId = '';
    act(() => {
      conversationId = vista.latest().ensureConversation();
    });
    act(() => {
      vista.latest().deleteConversation(conversationId);
    });
    expect(vista.latest().conversations).toEqual([]);
    expect(vista.latest().currentConversationId).toBeNull();
  });

  it('clearAllConversations deja la lista vacía y currentConversationId en null', () => {
    const vista = montar();
    act(() => {
      vista.latest().ensureConversation();
    });
    act(() => {
      vista.latest().startNewConversation();
    });
    act(() => {
      vista.latest().ensureConversation();
    });
    expect(vista.latest().conversations).toHaveLength(2);
    act(() => {
      vista.latest().clearAllConversations();
    });
    expect(vista.latest().conversations).toEqual([]);
    expect(vista.latest().currentConversationId).toBeNull();
  });
});

describe('persistencia local', () => {
  it('tras addMessage el texto del mensaje queda en localStorage', () => {
    const vista = montar();
    act(() => {
      const conversationId = vista.latest().ensureConversation();
      vista.latest().addMessage(conversationId, 'user', 'text', 'hola');
    });
    expect(localStorage.getItem(CONVERSATIONS_STORAGE_KEY)).toContain('hola');
  });

  it('un evento storage con la clave del historial recarga las conversaciones desde localStorage', () => {
    const vista = montar();
    saveConversations([conversacionDelServidor('conv_otra_pestana', 'Desde otra pestaña')]);
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: CONVERSATIONS_STORAGE_KEY }));
    });
    expect(vista.latest().conversations.map((conversation) => conversation.id)).toEqual([
      'conv_otra_pestana',
    ]);
  });

  it('un evento storage con otra clave no cambia las conversaciones', () => {
    const vista = montar();
    saveConversations([conversacionDelServidor('conv_otra_pestana')]);
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'otra_clave' }));
    });
    expect(vista.latest().conversations).toEqual([]);
  });

  it('en modo local nunca llama a create ni a appendMessage del repositorio', () => {
    const vista = montar();
    act(() => {
      const conversationId = vista.latest().ensureConversation();
      vista.latest().addMessage(conversationId, 'user', 'text', 'hola');
    });
    expect(vista.latest().visibleMessages).toHaveLength(1);
    expect(repo.create).not.toHaveBeenCalled();
    expect(repo.appendMessage).not.toHaveBeenCalled();
  });
});
