import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getConversationRepository, isRemoteConversationMode } from '../lib/storage';
import type { Message } from '../types';
import {
  conversacionDelServidor,
  crearRepositorioFalso,
  renderUseConversations,
  UUID_SERVIDOR,
  UUID_SERVIDOR_DOS,
  type ViewUseConversations,
} from './useConversations.testkit';

vi.mock('../lib/storage', async () => {
  const actual = await vi.importActual<typeof import('../lib/storage')>('../lib/storage');
  return {
    ...actual,
    isRemoteConversationMode: vi.fn(() => true),
    getConversationRepository: vi.fn(),
  };
});

const MARCA_DE_TIEMPO_MENSAJE = 1_700_000_000_000;

let view: ViewUseConversations | null = null;
let repo = crearRepositorioFalso();

function montar(): ViewUseConversations {
  view = renderUseConversations();
  return view;
}

/** Deja que se resuelvan las promesas pendientes del hook y de sus efectos. */
async function dejarResolverPromesas(): Promise<void> {
  await act(async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  });
}

/** Monta y deja resolver la carga inicial, para que no sobrescriba las conversaciones creadas después. */
async function montarYCargar(): Promise<ViewUseConversations> {
  const vistaCargada = montar();
  await dejarResolverPromesas();
  return vistaCargada;
}

beforeEach(() => {
  localStorage.clear();
  repo = crearRepositorioFalso();
  vi.mocked(isRemoteConversationMode).mockReturnValue(true);
  vi.mocked(getConversationRepository).mockReturnValue(repo);
});

afterEach(() => {
  view?.unmount();
  view = null;
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('carga inicial remota', () => {
  it('con list resolviendo una conversación, conversations queda con esa conversación', async () => {
    const historialPrevio = conversacionDelServidor(UUID_SERVIDOR, 'Historial previo');
    repo.list.mockResolvedValueOnce([historialPrevio]);
    const vista = await montarYCargar();
    await dejarResolverPromesas();
    expect(vista.latest().conversations).toEqual([historialPrevio]);
  });

  it('con list rechazando, conversations queda vacío y no lanza', async () => {
    const avisos = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    repo.list.mockRejectedValueOnce(new Error('sin red'));
    const vista = await montarYCargar();
    await dejarResolverPromesas();
    expect(vista.latest().conversations).toEqual([]);
    expect(avisos).toHaveBeenCalled();
  });
});

describe('creación remota', () => {
  it('ensureConversation devuelve un id conv_ y al resolver create pasa al UUID del servidor', async () => {
    const vista = await montarYCargar();
    let idLocal = '';
    act(() => {
      idLocal = vista.latest().ensureConversation();
      vista.latest().addMessage(idLocal, 'user', 'text', 'hola');
    });
    expect(idLocal.startsWith('conv_')).toBe(true);
    expect(repo.create).toHaveBeenCalledTimes(1);
    expect(repo.create).toHaveBeenCalledWith(null);
    await dejarResolverPromesas();
    expect(vista.latest().resolveLiveConvId(idLocal)).toBe(UUID_SERVIDOR);
    expect(vista.latest().currentConversationId).toBe(UUID_SERVIDOR);
    const conversacion = vista.latest().conversations[0];
    expect(conversacion?.id).toBe(UUID_SERVIDOR);
    expect(conversacion?.title).toBe('hola');
    expect(conversacion?.messages.map((message) => message.content)).toEqual(['hola']);
  });

  it('persistUserMessageForN8n devuelve lo que devuelve appendMessage con el id ya resuelto', async () => {
    const vista = await montarYCargar();
    let idLocal = '';
    act(() => {
      idLocal = vista.latest().ensureConversation();
    });
    await dejarResolverPromesas();
    repo.appendMessage.mockResolvedValueOnce('id-mensaje-remoto');
    const mensaje: Message = {
      role: 'user',
      type: 'text',
      content: 'hola',
      timestamp: MARCA_DE_TIEMPO_MENSAJE,
    };
    const idMensaje = await vista.latest().persistUserMessageForN8n(idLocal, mensaje);
    expect(idMensaje).toBe('id-mensaje-remoto');
    expect(repo.appendMessage).toHaveBeenCalledWith(UUID_SERVIDOR, mensaje);
  });
});

describe('borrado y detalle remotos', () => {
  it('deleteConversation con el id vivo (UUID) tras create llama repo.delete con el UUID y quita la conversación', async () => {
    const vista = await montarYCargar();
    let idLocal = '';
    act(() => {
      idLocal = vista.latest().ensureConversation();
    });
    await dejarResolverPromesas();
    act(() => {
      vista.latest().deleteConversation(vista.latest().resolveLiveConvId(idLocal));
    });
    await dejarResolverPromesas();
    expect(repo.delete).toHaveBeenCalledWith(UUID_SERVIDOR);
    expect(vista.latest().conversations).toEqual([]);
  });

  it('clearAllConversations llama repo.delete una vez por conversación y deja la lista vacía', async () => {
    repo.create
      .mockResolvedValueOnce(conversacionDelServidor(UUID_SERVIDOR))
      .mockResolvedValueOnce(conversacionDelServidor(UUID_SERVIDOR_DOS));
    const vista = await montarYCargar();
    act(() => {
      vista.latest().ensureConversation();
    });
    await dejarResolverPromesas();
    act(() => {
      vista.latest().startNewConversation();
    });
    act(() => {
      vista.latest().ensureConversation();
    });
    await dejarResolverPromesas();
    expect(vista.latest().conversations).toHaveLength(2);
    act(() => {
      vista.latest().clearAllConversations();
    });
    await dejarResolverPromesas();
    expect(repo.delete).toHaveBeenCalledTimes(2);
    expect(repo.delete).toHaveBeenCalledWith(UUID_SERVIDOR);
    expect(repo.delete).toHaveBeenCalledWith(UUID_SERVIDOR_DOS);
    expect(vista.latest().conversations).toEqual([]);
  });

  it('loadConversation fija la actual y conserva el título y los mensajes locales si el detalle viene vacío', async () => {
    const vista = await montarYCargar();
    let idLocal = '';
    act(() => {
      idLocal = vista.latest().ensureConversation();
    });
    act(() => {
      vista.latest().addMessage(idLocal, 'user', 'text', 'hola');
    });
    await dejarResolverPromesas();
    repo.getDetail.mockResolvedValueOnce(conversacionDelServidor(UUID_SERVIDOR, null));
    act(() => {
      vista.latest().loadConversation(UUID_SERVIDOR);
    });
    await dejarResolverPromesas();
    expect(vista.latest().currentConversationId).toBe(UUID_SERVIDOR);
    const conversacion = vista.latest().conversations[0];
    expect(conversacion?.title).toBe('hola');
    expect(conversacion?.messages.map((message) => message.content)).toEqual(['hola']);
  });

  it('si getDetail rechaza, loadConversation no lanza y deja la conversación como estaba', async () => {
    const avisos = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    repo.getDetail.mockRejectedValueOnce(new Error('no encontrada'));
    const vista = await montarYCargar();
    act(() => {
      vista.latest().ensureConversation();
    });
    await dejarResolverPromesas();
    const conversacionesAntes = vista.latest().conversations;
    act(() => {
      vista.latest().loadConversation(UUID_SERVIDOR);
    });
    await dejarResolverPromesas();
    expect(avisos).toHaveBeenCalled();
    expect(vista.latest().conversations).toEqual(conversacionesAntes);
  });
});
