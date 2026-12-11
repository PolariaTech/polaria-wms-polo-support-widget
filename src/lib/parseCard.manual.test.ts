import { describe, expect, it } from 'vitest';
import { parseCard } from './parseCard';

const MANUAL = { type: 'manual', sources: ['Guía de pedidos'], feedback: true };

describe('parseCard: tarjeta manual', () => {
  it('accepts a manual card with one source and feedback true', () => {
    expect(parseCard(MANUAL)).toEqual(MANUAL);
  });

  it('accepts a manual card with no sources', () => {
    expect(parseCard({ ...MANUAL, sources: [] })).toEqual({ ...MANUAL, sources: [] });
  });

  it('rejects a manual card whose feedback is false', () => {
    expect(parseCard({ ...MANUAL, feedback: false })).toBeUndefined();
  });

  it('rejects a manual card whose sources is not an array', () => {
    expect(parseCard({ ...MANUAL, sources: 'Guía de pedidos' })).toBeUndefined();
  });

  it('rejects a manual card with an empty source', () => {
    expect(parseCard({ ...MANUAL, sources: ['Guía de pedidos', ''] })).toBeUndefined();
  });

  it('rejects a manual card with a source made only of spaces', () => {
    expect(parseCard({ ...MANUAL, sources: ['   '] })).toBeUndefined();
  });

  it('rejects a manual card with a source that is a number', () => {
    expect(parseCard({ ...MANUAL, sources: [42] })).toBeUndefined();
  });

  it('rejects a manual card with six sources', () => {
    expect(parseCard({ ...MANUAL, sources: ['A', 'B', 'C', 'D', 'E', 'F'] })).toBeUndefined();
  });

  it('never keeps a target that comes in the payload, because only the widget sets it', () => {
    const parsed = parseCard({ ...MANUAL, target: { conversationId: 'conv-de-prueba', messageId: 'msg-de-prueba' } });
    expect(parsed).toEqual(MANUAL);
    expect(parsed).not.toHaveProperty('target');
  });
});
