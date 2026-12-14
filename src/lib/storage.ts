/**
 * storage.ts — Persistencia de conversaciones.
 *
 * Producción (embed Polaria): `RemoteConversationRepository` vía API WMS
 * (`widget_conversacion` / `widget_mensaje`). localStorage queda como fallback
 * de desarrollo/offline — no es fuente de verdad en prod (docs/SEGURIDAD.md).
 */
import type { Conversation, Message, MessageRole, MessageType } from '../types';
import { t } from '../i18n';
import { getEmbedRuntimeConfig } from './embedConfig';
import { RemoteConversationRepository } from './conversationApi';
import { coalesceImageCaptionMessages } from './imageCaption';
import { captionForType, isMessageType, isPlaceholderTitle, titleForMediaType } from './messageMedia';

export {
  coalesceImageCaptionMessages,
  decodeImageContent,
  encodeImageContent,
  IMAGE_CAPTION_SEP,
} from './imageCaption';

export const CONVERSATIONS_STORAGE_KEY = 'mateo_chat_conversations';

/**
 * Versión del esquema de lo persistido en `CONVERSATIONS_STORAGE_KEY`. Subir
 * este número junto con un cambio a `Message`/`Conversation` (types.ts) que
 * no sea compatible con datos ya guardados.
 */
const CURRENT_SCHEMA_VERSION = 1;

interface StoredData {
  schemaVersion: number;
  conversations: Conversation[];
}

/** Contrato de persistencia (local o remoto). */
export interface ConversationRepository {
  list(): Promise<Conversation[]>;
  create(titulo?: string | null): Promise<Conversation>;
  getDetail(id: string): Promise<Conversation>;
  /** Persiste el mensaje y devuelve su id (`id_mensaje` remoto o id local). */
  appendMessage(id: string, message: Message): Promise<string>;
  delete(id: string): Promise<void>;
  /** Guarda el título en el servidor. Solo lo implementa el remoto (POL-514). */
  rename?(conversationId: string, title: string): Promise<void>;
  /** Persistencia completa (solo local / cache). Remoto no-op o mirror. */
  saveAll?(conversations: Conversation[]): Promise<boolean>;
}

function isMessage(value: unknown): value is Message {
  if (typeof value !== 'object' || value === null) return false;
  const m = value as Record<string, unknown>;
  return (
    (m.role === 'user' || m.role === 'ai') &&
    isMessageType(m.type) &&
    typeof m.content === 'string' &&
    typeof m.timestamp === 'number' &&
    (m.isError === undefined || typeof m.isError === 'boolean') &&
    (m.caption === undefined || typeof m.caption === 'string') &&
    (m.id === undefined || typeof m.id === 'string')
  );
}

function isConversation(value: unknown): value is Conversation {
  if (typeof value !== 'object' || value === null) return false;
  const c = value as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    (c.title === null || typeof c.title === 'string') &&
    typeof c.createdAt === 'number' &&
    typeof c.updatedAt === 'number' &&
    Array.isArray(c.messages) &&
    c.messages.every(isMessage)
  );
}

function isStoredData(value: unknown): value is StoredData {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.schemaVersion === 'number' && Array.isArray(v.conversations);
}

/** Carga el historial de conversaciones guardado en localStorage. */
export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(CONVERSATIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);

    const rawList = Array.isArray(parsed) ? parsed : isStoredData(parsed) ? parsed.conversations : null;

    if (isStoredData(parsed) && parsed.schemaVersion > CURRENT_SCHEMA_VERSION) {
      console.warn(
        `Se descartó el historial: versión de esquema ${parsed.schemaVersion} no soportada (actual: ${CURRENT_SCHEMA_VERSION}).`,
      );
      return [];
    }

    if (rawList === null) return [];
    const valid = rawList.filter(isConversation);
    if (valid.length !== rawList.length) {
      console.warn(
        `Se descartaron ${rawList.length - valid.length} conversación(es) corrupta(s) del historial.`,
      );
    }
    return backfillMissingTitles(
      valid.map((conv) => ({
        ...conv,
        messages: coalesceImageCaptionMessages(conv.messages),
      })),
    );
  } catch {
    return [];
  }
}

/** Rellena `title` desde el primer mensaje del usuario cuando quedó en null. */
function backfillMissingTitles(conversations: Conversation[]): Conversation[] {
  return conversations.map((conv) => {
    if (conv.title?.trim()) return conv;
    const firstUser = conv.messages.find(
      (m) => m.role === 'user' && !m.isError && (m.caption?.trim() || m.content.trim()),
    );
    if (!firstUser) return conv;
    const title = titleFromUserMessage(firstUser.type, firstUser.content, firstUser.caption);
    return title ? { ...conv, title } : conv;
  });
}

/** Persiste el arreglo de conversaciones completo en localStorage. */
export function saveConversations(conversations: Conversation[]): boolean {
  try {
    const data: StoredData = { schemaVersion: CURRENT_SCHEMA_VERSION, conversations };
    localStorage.setItem(CONVERSATIONS_STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    console.warn('No se pudo guardar el historial de conversaciones:', err);
    return false;
  }
}

/** Fallback dev/offline: localStorage. */
export class LocalStorageRepository implements ConversationRepository {
  async list(): Promise<Conversation[]> {
    return loadConversations();
  }

  async create(titulo?: string | null): Promise<Conversation> {
    const conv = createConversation();
    if (titulo) conv.title = titulo.slice(0, CONVERSATION_TITLE_MAX_LEN);
    const all = [conv, ...loadConversations()];
    saveConversations(all);
    return conv;
  }

  async getDetail(id: string): Promise<Conversation> {
    const found = loadConversations().find((c) => c.id === id);
    if (!found) throw new Error(`Conversación no encontrada: ${id}`);
    return found;
  }

  async appendMessage(id: string, message: Message): Promise<string> {
    const messageId = message.id?.trim() || newMessageId();
    const all = loadConversations();
    const next = addMessage(
      all,
      id,
      message.role,
      message.type,
      message.content,
      message.timestamp,
      message.caption,
      message.isError,
    );
    saveConversations(next);
    return messageId;
  }

  async delete(id: string): Promise<void> {
    saveConversations(deleteConversation(loadConversations(), id));
  }

  async saveAll(conversations: Conversation[]): Promise<boolean> {
    return saveConversations(conversations);
  }
}

const localRepo = new LocalStorageRepository();

/** Resuelve el repositorio activo según `conversationApiBase` del embed. */
export function getConversationRepository(): ConversationRepository {
  const base = getEmbedRuntimeConfig().conversationApiBase;
  if (base) return new RemoteConversationRepository(base);
  return localRepo;
}

export function isRemoteConversationMode(): boolean {
  return Boolean(getEmbedRuntimeConfig().conversationApiBase);
}

/**
 * Id de mensaje local (standalone / fallback). Mismo patrón que ADR-0004 —
 * sin `crypto.randomUUID()` para no romper contextos no-HTTPS.
 * En embed el id real viene de `widget_mensaje.id_mensaje` vía API.
 */
export function newMessageId(): string {
  return 'msg_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
}

/** Crea una nueva conversación vacía. */
export function createConversation(): Conversation {
  return {
    id: 'conv_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8),
    title: null,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    messages: [],
  };
}

/** Longitud máxima del título persistido / mostrado en el historial. */
export const CONVERSATION_TITLE_MAX_LEN = 40;

/**
 * Título a partir de un mensaje de usuario (texto truncado o "Imagen").
 * No usa mensajes de IA ni errores.
 */
export function titleFromUserMessage(
  type: MessageType,
  content: string,
  titleOverride?: string,
): string | null {
  const override = titleOverride?.trim();
  if (override) return override.slice(0, CONVERSATION_TITLE_MAX_LEN);
  const trimmed = content.trim();
  if (!trimmed) return null;
  if (type !== 'text') return titleForMediaType(type);
  return trimmed.slice(0, CONVERSATION_TITLE_MAX_LEN);
}

/**
 * Título visible en el historial: título guardado, o primer mensaje del usuario,
 * o el fallback i18n ("Nueva conversación").
 */
export function deriveConversationTitle(
  conv: Pick<Conversation, 'title' | 'messages'>,
  fallback: string = t('historyDefaultTitle'),
): string {
  const saved = conv.title?.trim();
  if (saved) return saved;

  const firstUser = conv.messages.find(
    (m) => m.role === 'user' && !m.isError && (m.caption?.trim() || m.content.trim()),
  );
  if (!firstUser) return fallback;

  return (
    titleFromUserMessage(firstUser.type, firstUser.content, firstUser.caption) ?? fallback
  );
}

export function addMessage(
  conversations: Conversation[],
  convId: string,
  role: MessageRole,
  type: MessageType,
  content: string,
  timestamp: number = Date.now(),
  titleOverride?: string,
  isError?: boolean,
): Conversation[] {
  const index = conversations.findIndex((c) => c.id === convId);
  if (index === -1) return conversations;

  const conv = conversations[index];
  if (!conv) return conversations;

  // Solo el primer mensaje real nombra la conversación; un texto mejora el marcador de imagen o video.
  const hasPriorUserMessage = conv.messages.some(
    (m) => m.role === 'user' && !m.isError && m.content.trim(),
  );
  const canSetTitle =
    role === 'user' &&
    !isError &&
    ((conv.title == null && !hasPriorUserMessage) ||
      (isPlaceholderTitle(conv.title) && type === 'text'));

  const nextTitle = canSetTitle
    ? titleFromUserMessage(type, content, titleOverride) ?? conv.title
    : conv.title;

  const caption = captionForType(type, titleOverride);

  const updated: Conversation = {
    ...conv,
    updatedAt: Date.now(),
    title: nextTitle,
    messages: [...conv.messages, { role, type, content, timestamp, isError, ...(caption ? { caption } : {}) }],
  };

  const next = [...conversations];
  next[index] = updated;
  return next;
}

export function replaceMessageContent(
  conversations: Conversation[],
  convId: string,
  type: MessageType,
  timestamp: number,
  newContent: string,
  newType: MessageType = type,
): Conversation[] {
  const index = conversations.findIndex((c) => c.id === convId);
  if (index === -1) return conversations;

  const conv = conversations[index];
  if (!conv) return conversations;

  const msgIndex = conv.messages.findIndex((m) => m.type === type && m.timestamp === timestamp);
  if (msgIndex === -1) return conversations;

  const nextMessages = [...conv.messages];
  const existing = nextMessages[msgIndex];
  if (!existing) return conversations;
  nextMessages[msgIndex] = { ...existing, type: newType, content: newContent };
  if (newType !== 'image') {
    delete nextMessages[msgIndex].caption;
  }

  const next = [...conversations];
  next[index] = { ...conv, messages: nextMessages };
  return next;
}

export function deleteConversation(
  conversations: Conversation[],
  convId: string,
): Conversation[] {
  return conversations.filter((c) => c.id !== convId);
}
