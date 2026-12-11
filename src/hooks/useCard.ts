import { useSyncExternalStore } from 'react';
import { getCard, subscribeCards } from '../lib/cardStore';
import type { Card } from '../types';

/** Tarjeta guardada para el mensaje de IA con ese timestamp, si la hay. */
export function useCard(timestamp: number): Card | undefined {
  return useSyncExternalStore(subscribeCards, () => getCard(timestamp));
}
