import type { CardItem, CardList, CardState } from '../types';

/** Grupo de filas de una tarjeta de listado: todas las solicitudes de un mismo estado. */
export interface CardGroup {
  rank: number;
  label: string;
  items: CardItem[];
}

/** Agrupa las solicitudes por rango (orden ascendente). Con `rank` solo deja las de ese rango. */
export function groupCardItems(items: CardItem[], rank: number | null): CardGroup[] {
  const visibles = rank === null ? items : items.filter((item) => item.state.rank === rank);
  const porRango = new Map<number, CardGroup>();
  for (const item of visibles) {
    const grupo = porRango.get(item.state.rank);
    if (grupo) {
      grupo.items.push(item);
    } else {
      porRango.set(item.state.rank, { rank: item.state.rank, label: item.state.label, items: [item] });
    }
  }
  return [...porRango.values()].sort((primero, segundo) => primero.rank - segundo.rank);
}

/** Cuántas solicitudes hay en cada rango; los rangos sin solicitudes no aparecen. */
export function countByRank(items: CardItem[]): Map<number, number> {
  const cuentas = new Map<number, number>();
  for (const item of items) {
    cuentas.set(item.state.rank, (cuentas.get(item.state.rank) ?? 0) + 1);
  }
  return cuentas;
}

/** Estados que ofrece el selector: los de la tarjeta; si no vienen, los que aparecen en las solicitudes. */
export function filterOptions(card: CardList): CardState[] {
  if (card.states && card.states.length > 0) return card.states;
  const unicos = new Map<number, CardState>();
  for (const item of card.items) {
    if (!unicos.has(item.state.rank)) unicos.set(item.state.rank, item.state);
  }
  return [...unicos.values()].sort((primero, segundo) => primero.rank - segundo.rank);
}
