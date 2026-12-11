/**
 * cardStore.ts — Tarjetas de Polo en memoria, indexadas por el timestamp del mensaje
 * de IA al que acompañan. No se persisten: al recargar la página se ve solo el texto.
 */
import type { Card } from '../types';

const MAX_CARDS = 100;

const cardsByTimestamp = new Map<number, Card>();
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const listener of listeners) listener();
}

/** Guarda la tarjeta; al pasar de 100 se descarta la más antigua. */
export function setCard(timestamp: number, card: Card): void {
  cardsByTimestamp.delete(timestamp);
  cardsByTimestamp.set(timestamp, card);
  if (cardsByTimestamp.size > MAX_CARDS) {
    const oldestTimestamp = cardsByTimestamp.keys().next().value;
    if (oldestTimestamp !== undefined) cardsByTimestamp.delete(oldestTimestamp);
  }
  notifyListeners();
}

export function getCard(timestamp: number): Card | undefined {
  return cardsByTimestamp.get(timestamp);
}

export function subscribeCards(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Vacía el almacén; solo lo usan las pruebas. */
export function clearCards(): void {
  cardsByTimestamp.clear();
}
