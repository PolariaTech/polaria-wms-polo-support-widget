import type { CardRegistered as CardRegisteredData } from '../../types';
import { t } from '../../i18n';

interface CardRegisteredProps {
  card: CardRegisteredData;
}

/** Franja de solicitud registrada: confirmación, clave y título completo, sin botones. */
export function CardRegistered({ card }: CardRegisteredProps) {
  return (
    <div role="group" aria-label={t('cardRegisteredTitle')} className="polo-card-registered">
      <svg className="polo-card-registered-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
      <div className="polo-card-registered-body">
        <p className="polo-card-registered-text">
          {t('cardRegisteredTitle')} <span className="polo-card-key">{card.key}</span>
        </p>
        <p className="polo-card-registered-title">{card.title}</p>
      </div>
    </div>
  );
}
