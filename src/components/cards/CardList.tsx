import { useState } from 'react';
import type { CardItem, CardList as CardListData, CardState } from '../../types';
import { t } from '../../i18n';
import { countByRank, filterOptions, groupCardItems, type CardGroup } from '../../lib/groupCardItems';
import { CardFilter } from './CardFilter';

export interface CardListProps {
  card: CardListData;
  /** La respuesta ya tiene una pregunta de seguimiento posterior: las filas no se pueden elegir. */
  answered: boolean;
  /** Hay un envío en curso: las filas no se pueden elegir. */
  sending: boolean;
  onPick: (key: string) => void;
}

/** Título de la lista: el general, o el del estado elegido con su cuenta. */
function tituloDeLista(selectedRank: number | null, options: CardState[], counts: Map<number, number>): string {
  if (selectedRank === null) return t('cardListTitle');
  const etiqueta = options.find((estado) => estado.rank === selectedRank)?.label ?? '';
  const cuenta = counts.get(selectedRank) ?? 0;
  const clave = cuenta === 1 ? 'cardListFilteredOne' : 'cardListFiltered';
  return t(clave, { state: etiqueta, count: cuenta });
}

interface FilaDeListaProps {
  item: CardItem;
  bloqueada: boolean;
  onPick: (key: string) => void;
}

/** Una solicitud: clave y título completo, sin recortar. Con `bloqueada` no se puede elegir. */
function FilaDeLista({ item, bloqueada, onPick }: FilaDeListaProps) {
  return (
    <button
      type="button"
      className="polo-card-row"
      aria-disabled={bloqueada || undefined}
      onClick={() => {
        if (!bloqueada) onPick(item.key);
      }}
    >
      <span className="polo-card-key">{item.key}</span>
      <span className="polo-card-title">{item.title}</span>
      <svg className="polo-card-chevron" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M9 6l6 6-6 6" />
      </svg>
    </button>
  );
}

interface GrupoDeFilasProps {
  group: CardGroup;
  bloqueada: boolean;
  onPick: (key: string) => void;
}

/** Encabezado del estado (punto de color, etiqueta y cuenta) y sus filas. */
function GrupoDeFilas({ group, bloqueada, onPick }: GrupoDeFilasProps) {
  return (
    <div className="polo-card-group">
      <div className="polo-card-group-head">
        <span className="polo-card-state" data-rank={group.rank}>
          {group.label}
        </span>
        <span className="polo-card-count">{group.items.length}</span>
      </div>
      {group.items.map((item) => (
        <FilaDeLista key={item.key} item={item} bloqueada={bloqueada} onPick={onPick} />
      ))}
    </div>
  );
}

/** Tarjeta de listado de Polo: selector de estado y solicitudes agrupadas. Filtrar no envía nada a la API. */
export function CardList({ card, answered, sending, onPick }: CardListProps) {
  const [selectedRank, setSelectedRank] = useState<number | null>(null);
  const options = filterOptions(card);
  const counts = countByRank(card.items);
  const groups = groupCardItems(card.items, selectedRank);
  const bloqueada = answered || sending;
  const titulo = tituloDeLista(selectedRank, options, counts);
  return (
    <div role="group" aria-label={titulo} className="polo-card-list">
      <p className="polo-card-heading">{titulo}</p>
      <CardFilter
        options={options}
        counts={counts}
        total={card.items.length}
        selectedRank={selectedRank}
        onSelect={setSelectedRank}
      />
      {groups.map((group) => (
        <GrupoDeFilas key={group.rank} group={group} bloqueada={bloqueada} onPick={onPick} />
      ))}
      {groups.length === 0 && <p className="polo-card-empty">{t('cardListEmptyState')}</p>}
      {card.hasMore && <p className="polo-card-more">{t('cardListHasMore')}</p>}
    </div>
  );
}
