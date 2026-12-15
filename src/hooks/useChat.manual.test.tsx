import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useChat, type UseChatResult } from './useChat';
import { clearCards, getCard } from '../lib/cardStore';
import { sendToN8n } from '../lib/messagesApi';
import type { CardList, CardManual } from '../types';

vi.mock('../lib/messagesApi', async () => {
  const actual = await vi.importActual<typeof import('../lib/messagesApi')>('../lib/messagesApi');
  return {
    ...actual,
    sendToN8n: vi.fn(),
  };
});

const REMOTE_MESSAGE_ID = '0053d141-8a76-4ae5-9c12-01135a1b2c3d';
const REMOTE_CONVERSATION_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

const MANUAL: CardManual = { type: 'manual', sources: ['Guía de empresa y cuenta'], feedback: true };
const LISTA: CardList = {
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

describe('useChat — tarjeta manual con su destino de retroalimentación', () => {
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
        resolveConversationIdForN8n: async () => REMOTE_CONVERSATION_ID,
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

  it('stores the manual card with the conversation and message ids sent to the webhook as its target', async () => {
    vi.mocked(sendToN8n).mockResolvedValue({ text: 'Respuesta del manual.', isError: false, card: MANUAL });
    const chat = mountChat();

    await act(async () => {
      await chat.api().sendMessage('¿Cuál es la diferencia entre empresa y cuenta?');
    });

    const mensajeEnviado = vi.mocked(sendToN8n).mock.calls[0]![0];
    expect(mensajeEnviado).toMatchObject({ conversation_id: REMOTE_CONVERSATION_ID, message_id: REMOTE_MESSAGE_ID });
    const replyTimestamp = timestampOfAiReply(chat.addMessage);
    expect(getCard(replyTimestamp)).toEqual({
      ...MANUAL,
      target: { conversationId: REMOTE_CONVERSATION_ID, messageId: REMOTE_MESSAGE_ID },
    });
  });

  it('stores a list card without any target, as before', async () => {
    vi.mocked(sendToN8n).mockResolvedValue({ text: 'Estas son tus solicitudes.', isError: false, card: LISTA });
    const chat = mountChat();

    await act(async () => {
      await chat.api().sendMessage('mis solicitudes');
    });

    expect(getCard(timestampOfAiReply(chat.addMessage))).toEqual(LISTA);
  });
});
