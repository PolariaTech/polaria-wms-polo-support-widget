import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getConversationRepository, isRemoteConversationMode } from '../lib/storage';
import type { Conversation } from '../types';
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

const VENTANA_SINCRONIA_MS = 400;

let view: ViewUseConversations | null = null;
let repo = crearRepositorioFalso();

function montar(): ViewUseConversations {
  view = renderUseConversations();
  return view;
}

/** Avanza el tiempo falso y deja correr las promesas que se disparan. */
async function avanzar(milisegundos: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milisegundos);
  });
}

/** Monta y deja resolver la carga inicial, para que no sobrescriba las conversaciones creadas después. */
async function montarYCargar(): Promise<ViewUseConversations> {
  const vistaCargada = montar();
  await avanzar(0);
  return vistaCargada;
}

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  repo = crearRepositorioFalso();
  vi.mocked(isRemoteConversationMode).mockReturnValue(true);
  vi.mocked(getConversationRepository).mockReturnValue(repo);
});

afterEach(() => {
  view?.unmount();
  view = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('sincronización de mensajes', () => {
  it('addMessage y 400 ms después appendMessage recibe el UUID del servidor y el contenido', async () => {
    const vista = await montarYCargar();
    let idLocal = '';
    act(() => {
      idLocal = vista.latest().ensureConversation();
      vista.latest().addMessage(idLocal, 'user', 'text', 'hola');
    });
    await avanzar(VENTANA_SINCRONIA_MS);
    expect(repo.appendMessage).toHaveBeenCalledTimes(1);
    expect(repo.appendMessage).toHaveBeenCalledWith(
      UUID_SERVIDOR,
      expect.objectContaining({ content: 'hola' }),
    );
  });

  it('addMessage con syncRemote en false no llama a appendMessage aunque pasen 400 ms', async () => {
    const vista = await montarYCargar();
    act(() => {
      const idLocal = vista.latest().ensureConversation();
      vista.latest().addMessage(idLocal, 'user', 'text', 'hola', Date.now(), undefined, undefined, false);
    });
    await avanzar(VENTANA_SINCRONIA_MS);
    expect(vista.latest().visibleMessages).toHaveLength(1);
    expect(repo.appendMessage).not.toHaveBeenCalled();
  });
});

describe('sincronización de mensajes en cola', () => {
  it('dos mensajes dentro de la ventana se envían ambos, en orden, en un solo flush', async () => {
    const vista = await montarYCargar();
    act(() => {
      const idLocal = vista.latest().ensureConversation();
      vista.latest().addMessage(idLocal, 'user', 'text', 'primero');
      vista.latest().addMessage(idLocal, 'user', 'text', 'segundo');
    });
    await avanzar(VENTANA_SINCRONIA_MS);
    expect(repo.appendMessage).toHaveBeenCalledTimes(2);
    const contenidosEnviados = repo.appendMessage.mock.calls.map(([, message]) => message.content);
    expect(contenidosEnviados).toEqual(['primero', 'segundo']);
  });

  it('mensajes encolados mientras create está en vuelo se envían con el UUID del servidor', async () => {
    let resolverCreate: (serverConversation: Conversation) => void = () => undefined;
    repo.create.mockReturnValueOnce(
      new Promise<Conversation>((resolve) => {
        resolverCreate = resolve;
      }),
    );
    const vista = await montarYCargar();
    act(() => {
      const idLocal = vista.latest().ensureConversation();
      vista.latest().addMessage(idLocal, 'user', 'text', 'hola');
    });
    await avanzar(VENTANA_SINCRONIA_MS);
    expect(repo.appendMessage).not.toHaveBeenCalled();
    await act(async () => {
      resolverCreate(conversacionDelServidor(UUID_SERVIDOR));
    });
    await avanzar(VENTANA_SINCRONIA_MS);
    const idsEnviados = repo.appendMessage.mock.calls.map(([remoteConversationId]) => remoteConversationId);
    expect(idsEnviados).toEqual([UUID_SERVIDOR]);
  });
});

describe('reintentos', () => {
  it('resolveConversationIdForN8n con un UUID devuelve ese mismo id y no vuelve a llamar a create', async () => {
    const vista = await montarYCargar();
    const idResuelto = await vista.latest().resolveConversationIdForN8n(UUID_SERVIDOR);
    expect(idResuelto).toBe(UUID_SERVIDOR);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('con create fallido, resolveConversationIdForN8n reintenta create y devuelve el segundo UUID conservando mensajes', async () => {
    const avisos = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    repo.create
      .mockRejectedValueOnce(new Error('fallo de red'))
      .mockResolvedValueOnce(conversacionDelServidor(UUID_SERVIDOR_DOS));
    const vista = await montarYCargar();
    let idLocal = '';
    act(() => {
      idLocal = vista.latest().ensureConversation();
      vista.latest().addMessage(idLocal, 'user', 'text', 'hola');
    });
    await avanzar(0);
    let idDevuelto = '';
    await act(async () => {
      idDevuelto = await vista.latest().resolveConversationIdForN8n(idLocal);
    });
    expect(avisos).toHaveBeenCalled();
    expect(repo.create).toHaveBeenCalledTimes(2);
    expect(idDevuelto).toBe(UUID_SERVIDOR_DOS);
    const conversacion = vista.latest().conversations[0];
    expect(conversacion?.id).toBe(UUID_SERVIDOR_DOS);
    expect(conversacion?.messages.map((message) => message.content)).toEqual(['hola']);
  });
});

describe('reintentos del flush', () => {
  it('flush con create fallido reintenta create y, con UUID_SERVIDOR_DOS, envía tras otros 400 ms', async () => {
    const avisos = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    repo.create
      .mockRejectedValueOnce(new Error('fallo de red'))
      .mockResolvedValueOnce(conversacionDelServidor(UUID_SERVIDOR_DOS));
    const vista = await montarYCargar();
    act(() => {
      const idLocal = vista.latest().ensureConversation();
      vista.latest().addMessage(idLocal, 'user', 'text', 'hola');
    });
    await avanzar(VENTANA_SINCRONIA_MS);
    expect(avisos).toHaveBeenCalled();
    expect(repo.create).toHaveBeenCalledTimes(2);
    expect(repo.appendMessage).not.toHaveBeenCalled();
    await avanzar(VENTANA_SINCRONIA_MS);
    expect(repo.appendMessage).toHaveBeenCalledTimes(1);
    expect(repo.appendMessage).toHaveBeenCalledWith(
      UUID_SERVIDOR_DOS,
      expect.objectContaining({ content: 'hola' }),
    );
  });

  it('si appendMessage rechaza, el mensaje no se pierde y sale en el siguiente flush, junto al nuevo', async () => {
    const avisos = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    repo.appendMessage
      .mockRejectedValueOnce(new Error('fallo de red'))
      .mockResolvedValueOnce('id-mensaje-reenviado');
    const vista = await montarYCargar();
    let idLocal = '';
    act(() => {
      idLocal = vista.latest().ensureConversation();
      vista.latest().addMessage(idLocal, 'user', 'text', 'hola');
    });
    await avanzar(VENTANA_SINCRONIA_MS);
    expect(avisos).toHaveBeenCalled();
    expect(repo.appendMessage).toHaveBeenCalledTimes(1);
    act(() => {
      vista.latest().addMessage(idLocal, 'user', 'text', 'otro');
    });
    await avanzar(VENTANA_SINCRONIA_MS);
    const contenidosEnviados = repo.appendMessage.mock.calls.map(([, message]) => message.content);
    expect(contenidosEnviados).toEqual(['hola', 'hola', 'otro']);
  });
});
