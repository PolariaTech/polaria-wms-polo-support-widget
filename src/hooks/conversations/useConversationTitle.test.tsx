import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRef, useState } from 'react';
import type { Conversation } from '../../types';
import type { ConversationRepository } from '../../lib/storage';
import { useConversationTitle } from './useConversationTitle';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const UUID_SERVIDOR = '0053d141-8a76-4ae5-9c12-01135a1b2c3d';
const ID_LOCAL = 'conv_123';
const TITULO_ACTUAL = 'Solicitud POL-1';
const TITULO_NUEVO = 'Solicitud POL-2';
const TITULO_TERCERO = 'Solicitud POL-3';

interface ParamsSonda {
  remote: boolean;
  repo: ConversationRepository;
  inicial: Conversation[];
  resolveLiveConvId: (convId: string) => string;
  resolveRemoteId: (convId: string) => Promise<string>;
}

interface ResultadoSonda {
  conversations: Conversation[];
  setConversationTitle: (convId: string, title: string) => void;
}

let resultadoActual: ResultadoSonda | null = null;
let root: Root | null = null;
let host: HTMLDivElement | null = null;

function Sonda(params: ParamsSonda) {
  const [conversations, setConversations] = useState<Conversation[]>(params.inicial);
  const conversationsRef = useRef<Conversation[]>(conversations);
  conversationsRef.current = conversations;
  const { setConversationTitle } = useConversationTitle({
    remote: params.remote,
    repo: params.repo,
    conversationsRef,
    setConversations,
    resolveLiveConvId: params.resolveLiveConvId,
    resolveRemoteId: params.resolveRemoteId,
  });
  resultadoActual = { conversations, setConversationTitle };
  return null;
}

function montar(params: ParamsSonda): void {
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => {
    root!.render(<Sonda {...params} />);
  });
}

function ultimo(): ResultadoSonda {
  if (!resultadoActual) throw new Error('La sonda aún no ha renderizado');
  return resultadoActual;
}

async function dejarPasarMicrotareas(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function conversacion(conversationId: string, title: string | null): Conversation {
  return { id: conversationId, title, createdAt: 1, updatedAt: 1, messages: [] };
}

function repoConRename(rename: ReturnType<typeof vi.fn>): ConversationRepository {
  return { rename } as unknown as ConversationRepository;
}

beforeEach(() => {
  resultadoActual = null;
});

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  host?.remove();
  root = null;
  host = null;
  vi.restoreAllMocks();
});

describe('useConversationTitle — modo remoto', () => {
  it('actualiza el título local y llama rename con el id remoto aunque se pase el id local', async () => {
    const rename = vi.fn(async () => undefined);
    montar({
      remote: true,
      repo: repoConRename(rename),
      inicial: [conversacion(UUID_SERVIDOR, TITULO_ACTUAL)],
      resolveLiveConvId: () => UUID_SERVIDOR,
      resolveRemoteId: async () => UUID_SERVIDOR,
    });

    await act(async () => {
      ultimo().setConversationTitle(ID_LOCAL, TITULO_NUEVO);
    });
    await dejarPasarMicrotareas();

    expect(ultimo().conversations[0]?.title).toBe(TITULO_NUEVO);
    expect(rename).toHaveBeenCalledTimes(1);
    expect(rename).toHaveBeenCalledWith(UUID_SERVIDOR, TITULO_NUEVO);
  });

  it('con el mismo título que ya tiene no llama rename', async () => {
    const rename = vi.fn(async () => undefined);
    montar({
      remote: true,
      repo: repoConRename(rename),
      inicial: [conversacion(UUID_SERVIDOR, TITULO_ACTUAL)],
      resolveLiveConvId: () => UUID_SERVIDOR,
      resolveRemoteId: async () => UUID_SERVIDOR,
    });

    await act(async () => {
      ultimo().setConversationTitle(UUID_SERVIDOR, TITULO_NUEVO);
    });
    await dejarPasarMicrotareas();
    expect(rename).toHaveBeenCalledTimes(1);

    await act(async () => {
      ultimo().setConversationTitle(UUID_SERVIDOR, TITULO_NUEVO);
    });
    await dejarPasarMicrotareas();

    expect(rename).toHaveBeenCalledTimes(1);
  });
});

describe('useConversationTitle — modo remoto, reintento', () => {
  it('si rename falla la primera vez y funciona al reintentar, no avisa', async () => {
    const avisos = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const rename = vi
      .fn()
      .mockRejectedValueOnce(new Error('red caída'))
      .mockResolvedValueOnce(undefined);
    montar({
      remote: true,
      repo: repoConRename(rename),
      inicial: [conversacion(UUID_SERVIDOR, TITULO_ACTUAL)],
      resolveLiveConvId: () => UUID_SERVIDOR,
      resolveRemoteId: async () => UUID_SERVIDOR,
    });

    await act(async () => {
      ultimo().setConversationTitle(UUID_SERVIDOR, TITULO_NUEVO);
    });
    await dejarPasarMicrotareas();

    expect(rename).toHaveBeenCalledTimes(2);
    expect(ultimo().conversations[0]?.title).toBe(TITULO_NUEVO);
    expect(avisos).not.toHaveBeenCalled();
  });
});

describe('useConversationTitle — modo remoto, rename falla siempre', () => {
  it('si rename rechaza siempre, reintenta una vez, restaura el título anterior y avisa una sola vez', async () => {
    const avisos = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const rename = vi.fn(async () => {
      throw new Error('red caída');
    });
    montar({
      remote: true,
      repo: repoConRename(rename),
      inicial: [conversacion(UUID_SERVIDOR, TITULO_ACTUAL)],
      resolveLiveConvId: () => UUID_SERVIDOR,
      resolveRemoteId: async () => UUID_SERVIDOR,
    });

    await act(async () => {
      ultimo().setConversationTitle(UUID_SERVIDOR, TITULO_NUEVO);
    });
    await dejarPasarMicrotareas();

    expect(rename).toHaveBeenCalledTimes(2);
    expect(ultimo().conversations[0]?.title).toBe(TITULO_ACTUAL);
    expect(avisos).toHaveBeenCalledTimes(1);
  });
});

describe('useConversationTitle — modo remoto, título cambiado durante el fallo', () => {
  it('si el título cambia mientras el guardado falla, no restaura sobre el título nuevo', async () => {
    const avisos = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const rechazosPendientes: Array<(error: Error) => void> = [];
    const rename = vi.fn((_remoteId: string, title: string) => {
      if (title !== TITULO_NUEVO) return Promise.resolve();
      return new Promise<void>((_resolver, rechazar) => {
        rechazosPendientes.push(rechazar);
      });
    });
    montar({
      remote: true,
      repo: repoConRename(rename),
      inicial: [conversacion(UUID_SERVIDOR, TITULO_ACTUAL)],
      resolveLiveConvId: () => UUID_SERVIDOR,
      resolveRemoteId: async () => UUID_SERVIDOR,
    });

    await act(async () => {
      ultimo().setConversationTitle(UUID_SERVIDOR, TITULO_NUEVO);
    });
    await dejarPasarMicrotareas();
    expect(rename).toHaveBeenCalledTimes(1);

    await act(async () => {
      ultimo().setConversationTitle(UUID_SERVIDOR, TITULO_TERCERO);
    });
    await dejarPasarMicrotareas();

    rechazosPendientes[0]?.(new Error('red caída'));
    await dejarPasarMicrotareas();
    expect(rechazosPendientes).toHaveLength(2);

    rechazosPendientes[1]?.(new Error('red caída'));
    await dejarPasarMicrotareas();

    expect(ultimo().conversations[0]?.title).toBe(TITULO_TERCERO);
    expect(avisos).toHaveBeenCalledTimes(1);
  });
});

describe('useConversationTitle — modo remoto, tras restaurar', () => {
  it('tras restaurar, un nuevo cambio al mismo título vuelve a guardarse', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const rename = vi
      .fn()
      .mockRejectedValueOnce(new Error('red caída'))
      .mockRejectedValueOnce(new Error('red caída'))
      .mockResolvedValueOnce(undefined);
    montar({
      remote: true,
      repo: repoConRename(rename),
      inicial: [conversacion(UUID_SERVIDOR, TITULO_ACTUAL)],
      resolveLiveConvId: () => UUID_SERVIDOR,
      resolveRemoteId: async () => UUID_SERVIDOR,
    });

    await act(async () => {
      ultimo().setConversationTitle(UUID_SERVIDOR, TITULO_NUEVO);
    });
    await dejarPasarMicrotareas();
    expect(ultimo().conversations[0]?.title).toBe(TITULO_ACTUAL);

    await act(async () => {
      ultimo().setConversationTitle(UUID_SERVIDOR, TITULO_NUEVO);
    });
    await dejarPasarMicrotareas();

    expect(rename).toHaveBeenCalledTimes(3);
    expect(ultimo().conversations[0]?.title).toBe(TITULO_NUEVO);
  });
});

describe('useConversationTitle — modo remoto, resolveRemoteId falla', () => {
  it('si resolveRemoteId rechaza siempre, restaura el título anterior y avisa una sola vez', async () => {
    const avisos = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const rename = vi.fn(async () => undefined);
    montar({
      remote: true,
      repo: repoConRename(rename),
      inicial: [conversacion(UUID_SERVIDOR, TITULO_ACTUAL)],
      resolveLiveConvId: () => UUID_SERVIDOR,
      resolveRemoteId: async () => {
        throw new Error('sin id remoto');
      },
    });

    await act(async () => {
      ultimo().setConversationTitle(UUID_SERVIDOR, TITULO_NUEVO);
    });
    await dejarPasarMicrotareas();

    expect(ultimo().conversations[0]?.title).toBe(TITULO_ACTUAL);
    expect(avisos).toHaveBeenCalledTimes(1);
  });
});

describe('useConversationTitle — modo local', () => {
  it('actualiza el estado y no llama rename', async () => {
    const rename = vi.fn(async () => undefined);
    montar({
      remote: false,
      repo: repoConRename(rename),
      inicial: [conversacion(ID_LOCAL, TITULO_ACTUAL)],
      resolveLiveConvId: (convId) => convId,
      resolveRemoteId: async (convId) => convId,
    });

    await act(async () => {
      ultimo().setConversationTitle(ID_LOCAL, TITULO_NUEVO);
    });
    await dejarPasarMicrotareas();

    expect(ultimo().conversations[0]?.title).toBe(TITULO_NUEVO);
    expect(rename).not.toHaveBeenCalled();
  });
});
