/**
 * parseCard.ts — Validación defensiva de la `card` que acompaña la respuesta de Polo.
 *
 * Sin librerías: cualquier forma inesperada se descarta y la respuesta queda solo
 * con su texto. Los objetos devueltos traen solo los campos conocidos.
 */
import type {
  Card,
  CardConfirm,
  CardManual,
  CardDetail,
  CardItem,
  CardList,
  CardRegistered,
  CardState,
  CardStep,
  CardStepStatus,
} from '../types';
import type { N8nReply } from './messagesApi';

const STEP_STATUSES = ['done', 'current', 'pending', 'blocked'] as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isStringOrNull(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function parseState(value: unknown): CardState | undefined {
  if (!isPlainObject(value)) return undefined;
  if (!isNonEmptyString(value.label) || !isNonNegativeInteger(value.rank)) return undefined;
  return { label: value.label, rank: value.rank };
}

function parseItem(value: unknown): CardItem | undefined {
  if (!isPlainObject(value)) return undefined;
  const state = parseState(value.state);
  if (!isNonEmptyString(value.key) || !isNonEmptyString(value.title) || !state) return undefined;
  if (!isStringOrNull(value.assignment) || !isStringOrNull(value.estimate)) return undefined;
  return {
    key: value.key,
    title: value.title,
    state,
    assignment: value.assignment,
    estimate: value.estimate,
  };
}

function parseItems(value: unknown): CardItem[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items: CardItem[] = [];
  for (const rawItem of value) {
    const item = parseItem(rawItem);
    if (!item) return undefined;
    items.push(item);
  }
  return items;
}

function parseStates(value: unknown): CardState[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const states: CardState[] = [];
  for (const rawState of value) {
    const state = parseState(rawState);
    if (!state) return undefined;
    states.push(state);
  }
  return states;
}

function isStepStatus(value: unknown): value is CardStepStatus {
  return STEP_STATUSES.some((status) => status === value);
}

function parseStep(value: unknown): CardStep | undefined {
  if (!isPlainObject(value) || !isNonEmptyString(value.label) || !isStepStatus(value.status)) return undefined;
  return { label: value.label, status: value.status };
}

function parseSteps(value: unknown): CardStep[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const steps: CardStep[] = [];
  for (const rawStep of value) {
    const step = parseStep(rawStep);
    if (!step) return undefined;
    steps.push(step);
  }
  return steps;
}

function parseList(value: Record<string, unknown>): CardList | undefined {
  const items = parseItems(value.items);
  if (!items || typeof value.hasMore !== 'boolean') return undefined;
  if (value.states === undefined) return { type: 'list', items, hasMore: value.hasMore };
  const states = parseStates(value.states);
  return states ? { type: 'list', items, hasMore: value.hasMore, states } : undefined;
}

function parseDetail(value: Record<string, unknown>): CardDetail | undefined {
  const steps = parseSteps(value.steps);
  if (!isNonEmptyString(value.key) || !isNonEmptyString(value.title) || !steps) return undefined;
  if (!isStringOrNull(value.createdLabel) || !isStringOrNull(value.assignment)) return undefined;
  if (!isStringOrNull(value.estimate)) return undefined;
  const detail: CardDetail = {
    type: 'detail',
    key: value.key,
    title: value.title,
    createdLabel: value.createdLabel,
    steps,
    assignment: value.assignment,
    estimate: value.estimate,
  };
  if (value.state === undefined) return detail;
  const state = parseState(value.state);
  return state ? { ...detail, state } : undefined;
}

/** Tarjeta de confirmación: el resumen se guarda tal cual llegó, con sus saltos de línea. */
function parseConfirm(value: Record<string, unknown>): CardConfirm | undefined {
  if (!isNonEmptyString(value.summary)) return undefined;
  const confirm: CardConfirm = { type: 'confirm', summary: value.summary };
  return isNonEmptyString(value.title) ? { ...confirm, title: value.title } : confirm;
}

/** Tarjeta de registro: clave y título de la solicitud ya creada. */
function parseRegistered(value: Record<string, unknown>): CardRegistered | undefined {
  if (!isNonEmptyString(value.key) || !isNonEmptyString(value.title)) return undefined;
  return { type: 'registered', key: value.key, title: value.title };
}

const MANUAL_MAX_SOURCES = 5;

/** Fuentes de la tarjeta de manual: de 0 a 5 textos no vacíos, sin espacios sobrantes. */
function parseSources(value: unknown): string[] | undefined {
  if (!Array.isArray(value) || value.length > MANUAL_MAX_SOURCES) return undefined;
  const sources: string[] = [];
  for (const rawSource of value) {
    if (!isNonEmptyString(rawSource)) return undefined;
    sources.push(rawSource.trim());
  }
  return sources;
}

/** Tarjeta de manual: fuentes y pregunta «¿Te sirvió?». El `target` nunca viene de la API. */
function parseManual(value: Record<string, unknown>): CardManual | undefined {
  const sources = parseSources(value.sources);
  if (!sources || value.feedback !== true) return undefined;
  return { type: 'manual', sources, feedback: true };
}

/** Devuelve la tarjeta validada, o `undefined` si la forma no es una tarjeta conocida y válida. Nunca lanza. */
export function parseCard(value: unknown): Card | undefined {
  if (!isPlainObject(value)) return undefined;
  if (value.type === 'list') return parseList(value);
  if (value.type === 'detail') return parseDetail(value);
  if (value.type === 'confirm') return parseConfirm(value);
  if (value.type === 'registered') return parseRegistered(value);
  if (value.type === 'manual') return parseManual(value);
  return undefined;
}

/**
 * Añade la tarjeta válida de `parsed` a la respuesta. Si la respuesta es un error
 * o no trae una tarjeta válida, devuelve la misma referencia de `reply`.
 */
export function withCard(reply: N8nReply, parsed: unknown): N8nReply {
  if (reply.isError || !isPlainObject(parsed)) return reply;
  const card = parseCard(parsed.card);
  return card ? { ...reply, card } : reply;
}

const CONVERSATION_TITLE_MAX_LENGTH = 255;

/**
 * Añade el `conversationTitle` de `parsed` a la respuesta, recortado a 255 caracteres.
 * Si no es un texto con contenido, devuelve `reply` sin la clave. Nunca lanza.
 */
export function withConversationTitle(reply: N8nReply, parsed: unknown): N8nReply {
  if (!isPlainObject(parsed) || !isNonEmptyString(parsed.conversationTitle)) return reply;
  const trimmed = parsed.conversationTitle.trim();
  const conversationTitle = Array.from(trimmed).slice(0, CONVERSATION_TITLE_MAX_LENGTH).join('');
  return { ...reply, conversationTitle };
}
