import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useChat, type UseChatResult } from './useChat';
import { clearCards, getCard } from '../lib/cardStore';
import { sendToN8n } from '../lib/messagesApi';
import type { CardList } from '../types';

vi.mock('../lib/messagesApi', async () => {
  const actual = await vi.importActual<typeof import('../lib/messagesApi')>('../lib/messagesApi');
  return {
    ...actual,
    sendToN8n: vi.fn(),
  };
});

const REMOTE_MESSAGE_ID = '0053d141-8a76-4ae5-9c12-01135a1b2c3d';

const CARD: CardList = {
  type: 'list',
  items: [
    {
      key: 'SOL-303',
      title: 'Pallet dañado en recepción',
      state: { label: 'Nueva', rank: 1 },
      assignment: null,
      estimate: null,
    },
  ],
  hasMore: false,
};

describe('useChat — tarjeta de la respuesta', () => {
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
    const addMessage = vi.fn();
    let api: UseChatResult | null = null;

    function Probe() {
      api = useChat({
        ensureConversation: () => 'conv_local',
        resolveConversationIdForN8n: async () => 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
        persistUserMessageForN8n: async () => REMOTE_MESSAGE_ID,
        addMessage,
        replaceMessage: vi.fn(),
        setConversationTitle: vi.fn(),
      });
      return null;
    }

    act(() => {
      root!.render(<Probe />);
    });

    return { api: () => api!, addMessage };
  }

  function timestampOfAiReply(addMessage: ReturnType<typeof vi.fn>): number {
    const aiCall = addMessage.mock.calls.find((call) => call[1] === 'ai');
    expect(aiCall).toBeDefined();
    return aiCall![4] as number;
  }

  it('guarda la tarjeta bajo el timestamp con el que se añade el mensaje de IA', async () => {
    vi.mocked(sendToN8n).mockResolvedValue({ text: 'Estas son tus solicitudes.', isError: false, card: CARD });
    const chat = mountChat();

    await act(async () => {
      await chat.api().sendMessage('mis solicitudes');
    });

    const replyTimestamp = timestampOfAiReply(chat.addMessage);
    expect(getCard(replyTimestamp)).toEqual(CARD);
  });

  it('no guarda ninguna tarjeta cuando la respuesta no trae card', async () => {
    vi.mocked(sendToN8n).mockResolvedValue({ text: 'hola', isError: false });
    const chat = mountChat();

    await act(async () => {
      await chat.api().sendMessage('hola');
    });

    expect(getCard(timestampOfAiReply(chat.addMessage))).toBeUndefined();
  });
});
