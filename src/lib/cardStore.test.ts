import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCards, getCard, setCard, subscribeCards } from './cardStore';
import type { CardList } from '../types';

const MAX_CARDS = 100;

function listWithKey(key: string): CardList {
  return {
    type: 'list',
    items: [{ key, title: `Solicitud ${key}`, state: { label: 'Nueva', rank: 1 }, assignment: null, estimate: null }],
    hasMore: false,
  };
}

beforeEach(() => {
  clearCards();
});

afterEach(() => {
  clearCards();
});

describe('cardStore', () => {
  it('stores a card and returns it by its timestamp', () => {
    const card = listWithKey('SOL-1');
    setCard(1000, card);
    expect(getCard(1000)).toEqual(card);
  });

  it('returns undefined for a timestamp without a card', () => {
    expect(getCard(4242)).toBeUndefined();
  });

  it('notifies the listeners on each set and stops after unsubscribe', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeCards(listener);
    setCard(1, listWithKey('SOL-1'));
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    setCard(2, listWithKey('SOL-2'));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('keeps at most 100 cards and drops the oldest one first', () => {
    for (let timestamp = 1; timestamp <= MAX_CARDS + 1; timestamp++) {
      setCard(timestamp, listWithKey(`SOL-${timestamp}`));
    }
    expect(getCard(1)).toBeUndefined();
    expect(getCard(2)).toBeDefined();
    expect(getCard(MAX_CARDS + 1)).toBeDefined();
  });

  it('returns the same reference from getCard while the card does not change', () => {
    setCard(5, listWithKey('SOL-5'));
    expect(getCard(5)).toBe(getCard(5));
  });
});
