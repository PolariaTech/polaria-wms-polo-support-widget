import { describe, expect, it } from 'vitest';
import { parseCard, withCard } from './parseCard';
import type { N8nReply } from './messagesApi';

const ITEM = {
  key: 'SOL-101',
  title: 'Pallet dañado en recepción',
  state: { label: 'En proceso', rank: 2 },
  assignment: 'Lucía Ortiz',
  estimate: null,
};

const VALID_LIST = { type: 'list', items: [ITEM], hasMore: false };

const LIST_WITH_STATES = {
  ...VALID_LIST,
  states: [
    { label: 'Nueva', rank: 1 },
    { label: 'En proceso', rank: 2 },
  ],
};

const REPLY: N8nReply = { text: 'Estas son tus solicitudes.', isError: false };

describe('parseCard', () => {
  it('accepts a valid list without states', () => {
    expect(parseCard(VALID_LIST)).toEqual(VALID_LIST);
  });

  it('accepts a valid list with states', () => {
    expect(parseCard(LIST_WITH_STATES)).toEqual(LIST_WITH_STATES);
  });

  it('accepts a list with no items', () => {
    expect(parseCard({ type: 'list', items: [], hasMore: false })).toEqual({
      type: 'list',
      items: [],
      hasMore: false,
    });
  });

  it('accepts a long title and null assignment and estimate as real data shapes', () => {
    const longTitle = 'Solicitud con descripción muy larga. '.repeat(60);
    const card = { type: 'list', items: [{ ...ITEM, title: longTitle, assignment: null }], hasMore: true };
    expect(parseCard(card)).toEqual(card);
  });

  it('rejects a card whose type is not list', () => {
    expect(parseCard({ ...VALID_LIST, type: 'confirm' })).toBeUndefined();
  });

  it('rejects an item without key', () => {
    expect(parseCard({ ...VALID_LIST, items: [{ ...ITEM, key: undefined }] })).toBeUndefined();
  });

  it('rejects an item whose title is a number', () => {
    expect(parseCard({ ...VALID_LIST, items: [{ ...ITEM, title: 1234 }] })).toBeUndefined();
  });

  it('rejects a state rank of -1', () => {
    expect(
      parseCard({ ...VALID_LIST, items: [{ ...ITEM, state: { label: 'Nueva', rank: -1 } }] }),
    ).toBeUndefined();
  });

  it('rejects a state rank that is not an integer', () => {
    expect(
      parseCard({ ...VALID_LIST, items: [{ ...ITEM, state: { label: 'Nueva', rank: 1.5 } }] }),
    ).toBeUndefined();
  });

  it('rejects hasMore given as a string', () => {
    expect(parseCard({ ...VALID_LIST, hasMore: 'no' })).toBeUndefined();
  });

  it('rejects an assignment given as a number', () => {
    expect(parseCard({ ...VALID_LIST, items: [{ ...ITEM, assignment: 7 }] })).toBeUndefined();
  });

  it('rejects a states entry that is not valid', () => {
    expect(parseCard({ ...VALID_LIST, states: [{ label: '', rank: 1 }] })).toBeUndefined();
  });

  it.each([null, 'lista', 42, undefined])('rejects the non-object value %j', (value) => {
    expect(parseCard(value)).toBeUndefined();
  });

  it('drops unknown keys in the card and in the items', () => {
    const parsed = parseCard({
      ...VALID_LIST,
      extra: 'x',
      items: [{ ...ITEM, phone: '+573000000000' }],
    });
    expect(parsed).toEqual(VALID_LIST);
    expect(parsed).not.toHaveProperty('extra');
    expect(parsed?.items[0]).not.toHaveProperty('phone');
  });
});

describe('withCard', () => {
  it('returns the same reference when the reply is an error', () => {
    const errorReply: N8nReply = { text: 'fallo', isError: true };
    expect(withCard(errorReply, { response: 'x', card: VALID_LIST })).toBe(errorReply);
  });

  it('returns the same reference when there is no card', () => {
    expect(withCard(REPLY, { response: 'x' })).toBe(REPLY);
  });

  it('returns the same reference when the card is invalid', () => {
    expect(withCard(REPLY, { response: 'x', card: { type: 'confirm' } })).toBe(REPLY);
  });

  it('adds the valid card to the reply text and keeps isError false', () => {
    expect(withCard(REPLY, { response: 'x', card: VALID_LIST })).toEqual({
      text: REPLY.text,
      isError: false,
      card: VALID_LIST,
    });
  });
});

const DETAIL_STEPS = [
  { label: 'Registrada', status: 'done' },
  { label: 'En revisión', status: 'done' },
  { label: 'Backlog', status: 'done' },
  { label: 'En progreso', status: 'current' },
  { label: 'En paso a producción', status: 'pending' },
  { label: 'Completado', status: 'pending' },
];

const VALID_DETAIL = {
  type: 'detail',
  key: 'POL-412',
  title: 'Error de credenciales después de redirigir al dashboard',
  createdLabel: '8 de diciembre de 2026',
  state: { label: 'En progreso', rank: 2 },
  steps: DETAIL_STEPS,
  assignment: 'Ana Martínez',
  estimate: '2 días estimados',
};

const DETAIL_WITHOUT_INFORMATION = {
  type: 'detail',
  key: 'POL-500',
  title: 'Solicitud sin estado todavía',
  createdLabel: null,
  steps: [],
  assignment: null,
  estimate: null,
};

describe('parseCard detail', () => {
  it('accepts a valid detail with state and steps', () => {
    expect(parseCard(VALID_DETAIL)).toEqual(VALID_DETAIL);
  });

  it('accepts a detail without state, with empty steps and a null createdLabel', () => {
    expect(parseCard(DETAIL_WITHOUT_INFORMATION)).toEqual(DETAIL_WITHOUT_INFORMATION);
  });

  it('rejects a step whose status is not one of the four known statuses', () => {
    const invented = { ...VALID_DETAIL, steps: [{ label: 'Registrada', status: 'waiting' }] };
    expect(parseCard(invented)).toBeUndefined();
  });

  it('rejects a step without label', () => {
    const withoutLabel = { ...VALID_DETAIL, steps: [{ status: 'done' }] };
    expect(parseCard(withoutLabel)).toBeUndefined();
  });

  it('rejects a state whose rank is negative', () => {
    expect(parseCard({ ...VALID_DETAIL, state: { label: 'En progreso', rank: -1 } })).toBeUndefined();
  });

  it('rejects steps that are not an array', () => {
    expect(parseCard({ ...VALID_DETAIL, steps: 'Registrada' })).toBeUndefined();
  });

  it('drops unknown keys and keeps the known fields', () => {
    const parsed = parseCard({ ...VALID_DETAIL, extra: 'no se muestra' });
    expect(parsed).toEqual(VALID_DETAIL);
    expect(parsed).not.toHaveProperty('extra');
  });

  it('keeps rejecting a card of type confirm', () => {
    expect(parseCard({ ...VALID_DETAIL, type: 'confirm' })).toBeUndefined();
  });

  it('rejects a step label that is a number, even inside a long valid detail', () => {
    const numericLabel = { ...VALID_DETAIL, steps: [...DETAIL_STEPS, { label: 42, status: 'pending' }] };
    expect(parseCard(numericLabel)).toBeUndefined();
  });

  it('accepts a long step label and a long title without cutting them', () => {
    const longLabel = 'Paso con una etiqueta muy larga '.repeat(8).trim();
    const longTitle = 'Título largo de prueba '.repeat(10).trim();
    const parsed = parseCard({
      ...VALID_DETAIL,
      title: longTitle,
      steps: [{ label: longLabel, status: 'current' }],
    });
    expect(parsed).toEqual({ ...VALID_DETAIL, title: longTitle, steps: [{ label: longLabel, status: 'current' }] });
  });
});
