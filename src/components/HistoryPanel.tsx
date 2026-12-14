import { useMemo } from 'react';
import type { Conversation } from '../types';
import { confirmDestructiveAction } from '../lib/alerts';
import { avisarFallo } from '../lib/avisarFallo';
import { esPolo } from '../lib/backendConfig';
import { deriveConversationTitle, isRemoteConversationMode } from '../lib/storage';
import { t, getLocaleTag } from '../i18n';

interface HistoryPanelProps {
  conversations: Conversation[];
  currentConversationId: string | null;
  onSelect: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  onClearAll: () => void;
}

interface Estilo {
  panel: string;
  nueva: string;
  lista: string;
  vacio: string;
  fila: string;
  filaActiva: string;
  filaInactiva: string;
  seleccion: string;
  titulo: string;
  fecha: string;
  quitar: string;
  todo: string;
  aviso: string;
}

/** Clases de n8n: se conservan tal cual. */
const ESTILO_N8N: Estilo = {
  panel: 'flex flex-col h-full overflow-hidden',
  nueva:
    'w-full text-left px-[12px] py-[10px] text-[12px] font-medium text-[#00E5CC] hover:bg-[rgba(0,229,204,0.08)] transition-colors border-b border-[rgba(248,248,246,0.08)] flex items-center gap-[6px] shrink-0 focus:outline-none focus:ring-2 focus:ring-[#00E5CC] focus:ring-offset-2 focus:ring-offset-transparent cursor-pointer',
  lista: 'overflow-y-auto flex flex-col flex-1',
  vacio: 'px-[12px] py-[16px] text-[11px] text-[rgba(248,248,246,0.35)] text-center',
  fila: 'group flex items-center border-b border-[rgba(248,248,246,0.05)] last:border-b-0 transition-colors',
  filaActiva: 'bg-[rgba(0,229,204,0.06)]',
  filaInactiva: 'hover:bg-white/5',
  seleccion:
    'flex-1 min-w-0 text-left px-[12px] py-[9px] focus:outline-none focus:ring-2 focus:ring-[#00E5CC] focus:ring-offset-2 focus:ring-offset-transparent cursor-pointer',
  titulo: 'text-[12px] text-[rgba(248,248,246,0.85)] truncate',
  fecha: 'text-[10px] text-[rgba(248,248,246,0.55)] mt-[2px]',
  quitar:
    'shrink-0 mr-[8px] w-[28px] h-[28px] flex items-center justify-center rounded-[8px] text-[rgba(248,248,246,0.35)] opacity-70 group-hover:opacity-100 hover:text-[#ff7b7b] hover:bg-[rgba(255,80,80,0.12)] transition-colors focus:outline-none focus:ring-2 focus:ring-[#00E5CC] focus:ring-offset-2 focus:ring-offset-transparent cursor-pointer',
  todo: 'w-full text-left px-[12px] py-[9px] text-[11px] text-[rgba(248,248,246,0.45)] hover:text-[rgba(248,248,246,0.75)] hover:bg-white/5 transition-colors border-t border-[rgba(248,248,246,0.08)] shrink-0 focus:outline-none focus:ring-2 focus:ring-[#00E5CC] focus:ring-offset-2 focus:ring-offset-transparent cursor-pointer',
  aviso:
    'px-[12px] py-[8px] text-[10px] text-[rgba(248,248,246,0.35)] text-center border-t border-[rgba(248,248,246,0.08)] shrink-0',
};

/** Clases de polo: estilo de la maqueta, definido en poloHistorial.css bajo `.polo`. */
const ESTILO_POLO: Estilo = {
  panel: 'polo-historial-panel',
  nueva: 'polo-historial-nueva',
  lista: 'polo-historial-lista',
  vacio: 'polo-historial-vacio',
  fila: 'polo-historial-conv',
  filaActiva: 'polo-historial-activa',
  filaInactiva: '',
  seleccion: 'polo-historial-seleccion',
  titulo: 'polo-historial-titulo',
  fecha: 'polo-historial-fecha',
  quitar: 'polo-historial-quitar',
  todo: 'polo-historial-todo',
  aviso: 'polo-historial-aviso',
};

async function confirmarEliminar(title: string): Promise<boolean> {
  return confirmDestructiveAction(t('historyDeleteConvTitle'), t('historyDeleteConvText', { title }), t('historyDeleteConvConfirm'));
}

async function confirmarBorrarTodo(): Promise<boolean> {
  return confirmDestructiveAction(t('historyClearAllTitle'), t('historyClearAllText'), t('historyClearAllConfirm'));
}

function TrashIcon() {
  return (
    <svg className="w-[14px] h-[14px]" fill="none" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 6h18" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path
        d="M8 6V4.75A1.75 1.75 0 0 1 9.75 3h4.5A1.75 1.75 0 0 1 16 4.75V6"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19 6v13.25A1.75 1.75 0 0 1 17.25 21H6.75A1.75 1.75 0 0 1 5 19.25V6"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M10 11v5M14 11v5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

interface HistoryRowProps {
  conv: Conversation;
  title: string;
  isActive: boolean;
  estilo: Estilo;
  onSelect: (id: string) => void;
  onDelete: (id: string, title: string) => Promise<void>;
}

function HistoryRow({ conv, title, isActive, estilo, onSelect, onDelete }: HistoryRowProps) {
  const dateStr = new Date(conv.updatedAt).toLocaleString(getLocaleTag(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <div className={`${estilo.fila} ${isActive ? estilo.filaActiva : estilo.filaInactiva}`}>
      <button onClick={() => onSelect(conv.id)} aria-current={isActive ? 'true' : undefined} className={estilo.seleccion}>
        <p className={estilo.titulo}>{title}</p>
        <p className={estilo.fecha}>{dateStr}</p>
      </button>
      <button onClick={() => onDelete(conv.id, title).catch(avisarFallo('[HistoryPanel] no se pudo borrar la conversación'))} aria-label={t('historyDeleteItemAria', { title })} className={estilo.quitar}>
        <TrashIcon />
      </button>
    </div>
  );
}

interface HistoryListProps {
  conversations: Conversation[];
  currentConversationId: string | null;
  estilo: Estilo;
  onSelect: (id: string) => void;
  onDelete: (id: string, title: string) => Promise<void>;
}

function HistoryList({ conversations, currentConversationId, estilo, onSelect, onDelete }: HistoryListProps) {
  return (
    <div className={estilo.lista}>
      {conversations.length === 0 ? (
        <div className={estilo.vacio}>{t('historyEmptyState')}</div>
      ) : (
        conversations.map((conv) => (
          <HistoryRow
            key={conv.id}
            conv={conv}
            title={deriveConversationTitle(conv)}
            isActive={conv.id === currentConversationId}
            estilo={estilo}
            onSelect={onSelect}
            onDelete={onDelete}
          />
        ))
      )}
    </div>
  );
}

/**
 * Contenido puro del historial (botón "Nueva conversación" + lista), sin el
 * "chrome" alrededor — lo envuelve `HistoryOverlay` (modo modal, reemplaza la
 * conversación) o `HistorySidebar` (modo pantalla completa, columna
 * persistente), que sí difieren en layout.
 */
export function HistoryPanel({ conversations, currentConversationId, onSelect, onNewConversation, onDeleteConversation, onClearAll }: HistoryPanelProps) {
  const polo = esPolo();
  const estilo = polo ? ESTILO_POLO : ESTILO_N8N;
  const sorted = useMemo(() => [...conversations].sort((conversationA, conversationB) => conversationB.updatedAt - conversationA.updatedAt), [conversations]);
  const aviso = polo && isRemoteConversationMode() ? t('historyPrivacyNoticeRemote') : t('historyPrivacyNotice');

  const handleDelete = async (id: string, title: string) => {
    if (await confirmarEliminar(title)) onDeleteConversation(id);
  };

  const handleClearAll = async () => {
    if (await confirmarBorrarTodo()) onClearAll();
  };

  return (
    <div className={estilo.panel}>
      <button onClick={onNewConversation} className={estilo.nueva}>
        <svg className="w-[12px] h-[12px]" fill="none" viewBox="0 0 12 12">
          <path d="M6 1.5V10.5M1.5 6H10.5" stroke="#00E5CC" strokeLinecap="round" strokeWidth="1.3" />
        </svg>
        {t('historyNewConversation')}
      </button>

      <HistoryList
        conversations={sorted}
        currentConversationId={currentConversationId}
        estilo={estilo}
        onSelect={onSelect}
        onDelete={handleDelete}
      />

      {sorted.length > 0 && (
        <button onClick={() => handleClearAll().catch(avisarFallo('[HistoryPanel] no se pudo borrar el historial'))} className={estilo.todo}>
          {t('historyClearAllButton')}
        </button>
      )}

      <p className={estilo.aviso}>{aviso}</p>
    </div>
  );
}
