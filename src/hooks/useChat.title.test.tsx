import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useChat, type UseChatResult } from './useChat';
import { clearCards } from '../lib/cardStore';
import { sendToN8n } from '../lib/messagesApi';

vi.mock('../lib/messagesApi', async () => {
  const actual = await vi.importActual<typeof import('../lib/messagesApi')>('../lib/messagesApi');
  return {
    ...actual,
    sendToN8n: vi.fn(),
  };
});

const REMOTE_MESSAGE_ID = '0053d141-8a76-4ae5-9c12-01135a1b2c3d';
const TITLE = 'Solicitud POL-3';

describe('useChat — título de conversación de la respuesta', () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;

  beforeEach(() => {
    vi.clearAllMocks();
    clearCards();
    vi.stubGlobal('navigator', { onLine: true });
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    host?.remove();
    root = null;
    host = null;
    clearCards();
    vi.unstubAllGlobals();
  });

  function mountChat() {
    const setConversationTitle = vi.fn();
    let api: UseChatResult | null = null;

    function Probe() {
      api = useChat({
        ensureConversation: () => 'conv_local',
        resolveConversationIdForN8n: async () => 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
        persistUserMessageForN8n: async () => REMOTE_MESSAGE_ID,
        addMessage: vi.fn(),
        replaceMessage: vi.fn(),
        setConversationTitle,
      });
      return null;
    }

    act(() => {
      root!.render(<Probe />);
    });

    return { api: () => api!, setConversationTitle };
  }

  it('al responder con título llama una vez a setConversationTitle con la conversación y el título', async () => {
    vi.mocked(sendToN8n).mockResolvedValue({ text: 'Listo.', isError: false, conversationTitle: TITLE });
    const chat = mountChat();

    await act(async () => {
      await chat.api().sendMessage('crea una solicitud');
    });

    expect(chat.setConversationTitle).toHaveBeenCalledTimes(1);
    expect(chat.setConversationTitle).toHaveBeenCalledWith('conv_local', TITLE);
  });

  it('sin título en la respuesta no llama a setConversationTitle', async () => {
    vi.mocked(sendToN8n).mockResolvedValue({ text: 'hola', isError: false });
    const chat = mountChat();

    await act(async () => {
      await chat.api().sendMessage('hola');
    });

    expect(chat.setConversationTitle).not.toHaveBeenCalled();
  });

  it('con una respuesta de error no llama a setConversationTitle aunque traiga título', async () => {
    vi.mocked(sendToN8n).mockResolvedValue({ text: 'Tuve un problema.', isError: true, conversationTitle: TITLE });
    const chat = mountChat();

    await act(async () => {
      await chat.api().sendMessage('crea una solicitud');
    });

    expect(chat.setConversationTitle).not.toHaveBeenCalled();
  });
});
