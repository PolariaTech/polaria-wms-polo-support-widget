import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { vi } from 'vitest';
import type { Conversation } from '../types';
import { useConversations, type UseConversationsResult } from './useConversations';

export const UUID_SERVIDOR = '0053d141-8a76-4ae5-9c12-01135a1b2c3d';
export const UUID_SERVIDOR_DOS = '1153d141-8a76-4ae5-9c12-01135a1b2c3e';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MARCA_DE_TIEMPO_FIJA = 1_700_000_000_000;

export interface ViewUseConversations {
  /** Resultado del hook en el último render. */
  latest: () => UseConversationsResult;
  unmount: () => void;
}

/** Monta un componente de prueba que llama `useConversations()` y guarda su último resultado. */
export function renderUseConversations(): ViewUseConversations {
  let latestResult: UseConversationsResult | null = null;

  function Probe() {
    latestResult = useConversations();
    return null;
  }

  const host = document.createElement('div');
  document.body.appendChild(host);
  const root: Root = createRoot(host);
  act(() => {
    root.render(<Probe />);
  });

  return {
    latest: () => {
      if (!latestResult) throw new Error('useConversations aún no ha renderizado');
      return latestResult;
    },
    unmount: () => {
      act(() => {
        root.unmount();
      });
      host.remove();
    },
  };
}

/** Conversación con la forma del servidor (sin mensajes por defecto). */
export function conversacionDelServidor(conversationId: string, titulo: string | null = null): Conversation {
  return {
    id: conversationId,
    title: titulo,
    createdAt: MARCA_DE_TIEMPO_FIJA,
    updatedAt: MARCA_DE_TIEMPO_FIJA,
    messages: [],
  };
}

/** Repositorio falso con un vi.fn por cada método de ConversationRepository. */
export function crearRepositorioFalso() {
  return {
    list: vi.fn(async (): Promise<Conversation[]> => []),
    create: vi.fn(async () => conversacionDelServidor(UUID_SERVIDOR)),
    getDetail: vi.fn(async (conversationId: string) => conversacionDelServidor(conversationId)),
    appendMessage: vi.fn(async () => 'id-mensaje-servidor'),
    delete: vi.fn(async (): Promise<void> => undefined),
    saveAll: vi.fn(async (): Promise<boolean> => true),
  };
}
