import { describe, expect, it, vi } from 'vitest';
import { construirVistaChatModal } from './vistaChatModal';

const ID_VISIBLE = 'conv-visible';
const ID_OTRA = 'conv-otra';
const ID_LOCAL = 'conv_local';
const ID_REMOTO = 'remote-uuid';
const TEXTO_EN_CURSO = 'Hola, te cuento';

type Argumentos = Parameters<typeof construirVistaChatModal>[0];

interface OpcionesVista {
  currentConversationId?: string | null;
  resolveLiveConvId?: (convId: string) => string;
  replyInProgress?: { convId: string; text: string } | null;
  isWorking?: boolean;
}

/** Arma solo lo que la vista lee del chat y de la conversación; el resto de los grupos son falsos vacíos. */
function vistaDeChat({
  currentConversationId = ID_VISIBLE,
  resolveLiveConvId = (convId: string) => convId,
  replyInProgress = null,
  isWorking = false,
}: OpcionesVista) {
  const conv = {
    conversations: [],
    currentConversationId,
    resolveLiveConvId,
    deleteConversation: vi.fn(),
    clearAllConversations: vi.fn(),
  };
  const chat = { isSending: true, replyInProgress, isWorking };
  const vista = construirVistaChatModal({
    conv,
    chat,
    ventana: {},
    acciones: {},
    lightboxSrc: null,
    setLightboxSrc: vi.fn(),
    draftRef: { current: '' },
  } as unknown as Argumentos);
  return vista.chat;
}

describe('respuesta en curso: solo en la conversación visible', () => {
  it('(i) con la misma conversación visible, la respuesta en curso y isWorking llegan al chat', () => {
    const chat = vistaDeChat({ replyInProgress: { convId: ID_VISIBLE, text: TEXTO_EN_CURSO }, isWorking: true });
    expect(chat.replyInProgress).toEqual({ convId: ID_VISIBLE, text: TEXTO_EN_CURSO });
    expect(chat.isWorking).toBe(true);
  });

  it('(ii) con otra conversación visible, la respuesta en curso es null e isWorking es false', () => {
    const chat = vistaDeChat({ replyInProgress: { convId: ID_OTRA, text: TEXTO_EN_CURSO }, isWorking: true });
    expect(chat.replyInProgress).toBeNull();
    expect(chat.isWorking).toBe(false);
  });

  it('(iii) con alias de id, la respuesta de la conversación local se muestra en su conversación remota', () => {
    const resolveLiveConvId = (convId: string) => (convId === ID_LOCAL ? ID_REMOTO : convId);
    const chat = vistaDeChat({
      currentConversationId: ID_REMOTO,
      resolveLiveConvId,
      replyInProgress: { convId: ID_LOCAL, text: TEXTO_EN_CURSO },
    });
    expect(chat.replyInProgress?.text).toBe(TEXTO_EN_CURSO);
  });

  it('(iv) sin respuesta en curso ni trabajo, replyInProgress es null e isWorking es false', () => {
    const chat = vistaDeChat({ replyInProgress: null, isWorking: false });
    expect(chat.replyInProgress).toBeNull();
    expect(chat.isWorking).toBe(false);
  });

  it('(v) isWorking con replyInProgress null (el evento working llegó antes del texto) pasa al chat', () => {
    const chat = vistaDeChat({ replyInProgress: null, isWorking: true });
    expect(chat.replyInProgress).toBeNull();
    expect(chat.isWorking).toBe(true);
  });
});
