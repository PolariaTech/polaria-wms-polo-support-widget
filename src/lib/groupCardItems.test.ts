import { describe, expect, it } from 'vitest';
import { countByRank, filterOptions, groupCardItems } from './groupCardItems';
import type { CardItem, CardList, CardState } from '../types';

const POR_VALIDAR: CardState = { label: 'Por validar', rank: 1 };
const EN_CURSO: CardState = { label: 'En progreso', rank: 2 };
const COMPLETADA: CardState = { label: 'Completada', rank: 5 };

function solicitud(key: string, state: CardState): CardItem {
  return { key, title: `Título de ${key}`, state, assignment: null, estimate: null };
}

const ITEMS_DESORDENADOS: CardItem[] = [
  solicitud('POL-1', COMPLETADA),
  solicitud('POL-9', EN_CURSO),
  solicitud('POL-2', POR_VALIDAR),
  solicitud('POL-7', EN_CURSO),
  solicitud('POL-4', EN_CURSO),
];

describe('groupCardItems', () => {
  it('orders the groups by rank ascending even when the items arrive unsorted', () => {
    const rangos = groupCardItems(ITEMS_DESORDENADOS, null).map((grupo) => grupo.rank);
    expect(rangos).toEqual([1, 2, 5]);
  });

  it('keeps the original order of the items inside each group', () => {
    const grupoEnCurso = groupCardItems(ITEMS_DESORDENADOS, null).find((grupo) => grupo.rank === 2);
    expect(grupoEnCurso?.items.map((item) => item.key)).toEqual(['POL-9', 'POL-7', 'POL-4']);
  });

  it('keeps only the items of the given rank when a rank is passed', () => {
    const grupos = groupCardItems(ITEMS_DESORDENADOS, 2);
    expect(grupos).toHaveLength(1);
    expect(grupos[0]?.items.map((item) => item.key)).toEqual(['POL-9', 'POL-7', 'POL-4']);
  });

  it('returns every item when the rank is null', () => {
    const total = groupCardItems(ITEMS_DESORDENADOS, null).reduce((suma, grupo) => suma + grupo.items.length, 0);
    expect(total).toBe(ITEMS_DESORDENADOS.length);
  });

  it('returns no groups when no item has the given rank', () => {
    expect(groupCardItems(ITEMS_DESORDENADOS, 99)).toEqual([]);
  });

  it('takes the label of the first item of each group', () => {
    const items = [
      solicitud('POL-1', { label: 'En curso', rank: 2 }),
      solicitud('POL-2', { label: 'Otra etiqueta', rank: 2 }),
    ];
    expect(groupCardItems(items, null)[0]?.label).toBe('En curso');
  });

  it('keeps a title of 140 characters and a null assignment untouched', () => {
    const tituloLargo = 'Reporte de inventario sin recorte: '.padEnd(140, 'con todas sus palabras ');
    const items: CardItem[] = [{ key: 'POL-5', title: tituloLargo, state: EN_CURSO, assignment: null, estimate: null }];
    const fila = groupCardItems(items, null)[0]?.items[0];
    expect(fila?.title).toHaveLength(140);
    expect(fila?.assignment).toBeNull();
  });
});

describe('countByRank', () => {
  it('counts the items of each rank and leaves out the ranks with no items', () => {
    const cuentas = countByRank(ITEMS_DESORDENADOS);
    expect(cuentas.get(1)).toBe(1);
    expect(cuentas.get(2)).toBe(3);
    expect(cuentas.get(5)).toBe(1);
    expect(cuentas.has(3)).toBe(false);
  });
});

describe('filterOptions', () => {
  function tarjeta(partes: Partial<CardList>): CardList {
    return { type: 'list', items: [], hasMore: false, ...partes };
  }

  it('uses the states the API delivers, in their order, when they come', () => {
    const estados: CardState[] = [COMPLETADA, POR_VALIDAR, EN_CURSO];
    const card = tarjeta({ items: [solicitud('POL-1', EN_CURSO)], states: estados });
    expect(filterOptions(card)).toEqual(estados);
  });

  it('derives the unique states of the items ordered by rank when states are missing', () => {
    const card = tarjeta({
      items: [solicitud('POL-1', COMPLETADA), solicitud('POL-2', EN_CURSO), solicitud('POL-3', EN_CURSO), solicitud('POL-4', POR_VALIDAR)],
    });
    expect(filterOptions(card)).toEqual([POR_VALIDAR, EN_CURSO, COMPLETADA]);
  });

  it('derives the states when the states list is empty', () => {
    const card = tarjeta({ items: [solicitud('POL-1', EN_CURSO)], states: [] });
    expect(filterOptions(card)).toEqual([EN_CURSO]);
  });

  it('[N-CARD-23] adds the state of an item that is missing from card.states after them', () => {
    const SIN_ESTADO: CardState = { label: 'Sin información de estado', rank: 99 };
    const card = tarjeta({
      items: [solicitud('POL-1', SIN_ESTADO)],
      states: [POR_VALIDAR, EN_CURSO],
    });
    expect(filterOptions(card)).toEqual([POR_VALIDAR, EN_CURSO, SIN_ESTADO]);
  });

  it('keeps the order of card.states when every item state is in it', () => {
    const estados: CardState[] = [EN_CURSO, COMPLETADA, POR_VALIDAR];
    const card = tarjeta({ items: [solicitud('POL-1', COMPLETADA), solicitud('POL-2', POR_VALIDAR)], states: estados });
    expect(filterOptions(card)).toEqual(estados);
  });
});
