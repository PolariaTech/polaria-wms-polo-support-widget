import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearCards, setCard } from '../lib/cardStore';
import type { CardList } from '../types';
import { useCard } from './useCard';

const CARD: CardList = {
  type: 'list',
  items: [{ key: 'SOL-7', title: 'Pallet dañado', state: { label: 'Nueva', rank: 1 }, assignment: null, estimate: null }],
  hasMore: false,
};

describe('useCard', () => {
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;

  beforeEach(() => {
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
  });

  it('returns undefined until a card is stored for the timestamp, then the card', () => {
    const seen: (CardList | undefined)[] = [];
    function Probe({ timestamp }: { timestamp: number }) {
      seen.push(useCard(timestamp));
      return null;
    }

    act(() => {
      root!.render(<Probe timestamp={7} />);
    });
    expect(seen[seen.length - 1]).toBeUndefined();

    act(() => {
      setCard(7, CARD);
    });
    expect(seen[seen.length - 1]).toEqual(CARD);
  });
});
