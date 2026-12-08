import { describe, expect, it, vi } from 'vitest';
import { construirVistaChatModal } from './vistaChatModal';

const ID_ACTIVA = 'conv-activa';
const ID_OTRA = 'conv-otra';
const BORRADOR_PRUEBA = 'borrador de prueba';

type Argumentos = Parameters<typeof construirVistaChatModal>[0];

function armarVista() {
  const conv = {
    conversations: [],
    currentConversationId: ID_ACTIVA,
    deleteConversation: vi.fn(),
    clearAllConversations: vi.fn(),
  };
  const draftRef = { current: BORRADOR_PRUEBA };
  const vista = construirVistaChatModal({
    conv,
    chat: {},
    ventana: {},
    acciones: {},
    lightboxSrc: null,
    setLightboxSrc: vi.fn(),
    draftRef,
  } as unknown as Argumentos);
  return { vista, conv, draftRef };
}

describe('borrador al borrar conversaciones desde el historial', () => {
  it('[W-BOR-12] al borrar la conversación activa, el borrador se vacía y se borra esa conversación', () => {
    const { vista, conv, draftRef } = armarVista();
    vista.history.onDeleteConversation(ID_ACTIVA);
    expect(draftRef.current).toBe('');
    expect(conv.deleteConversation).toHaveBeenCalledWith(ID_ACTIVA);
  });

  it('[W-BOR-13] CONTROL: al borrar otra conversación, el borrador se conserva', () => {
    const { vista, conv, draftRef } = armarVista();
    vista.history.onDeleteConversation(ID_OTRA);
    expect(draftRef.current).toBe(BORRADOR_PRUEBA);
    expect(conv.deleteConversation).toHaveBeenCalledWith(ID_OTRA);
  });

  it('[W-BOR-14] al borrar todas las conversaciones, el borrador se vacía', () => {
    const { vista, conv, draftRef } = armarVista();
    vista.history.onClearAll();
    expect(draftRef.current).toBe('');
    expect(conv.clearAllConversations).toHaveBeenCalledTimes(1);
  });
});
