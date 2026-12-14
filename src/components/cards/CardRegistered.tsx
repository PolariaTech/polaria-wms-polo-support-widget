import type { CardRegistered as CardRegisteredData } from '../../types';
import { t } from '../../i18n';
import { IconoTarjeta } from './IconoTarjeta';
import { ICONO_CHECK } from './iconosTarjeta';

interface CardRegisteredProps {
  card: CardRegisteredData;
}

/** Franja de solicitud registrada: confirmación, clave y título en una caja, y debajo la pregunta por algo más. */
export function CardRegistered({ card }: CardRegisteredProps) {
  return (
    <div role="group" aria-label={t('cardRegisteredTitle')} className="polo-card-registered-stack">
      <div className="polo-card-registered">
        <span className="polo-card-registered-icon">
          <IconoTarjeta trazos={ICONO_CHECK} tamano={16} grosor={2} />
        </span>
        <div className="polo-card-registered-body">
          <p className="polo-card-registered-text">{t('cardRegisteredTitle')}</p>
          <p className="polo-card-registered-key">
            <span className="polo-card-key">{card.key}</span>
          </p>
          <p className="polo-card-registered-title">{card.title}</p>
        </div>
      </div>
      <p className="polo-card-registered-more">{t('cardRegisteredMore')}</p>
    </div>
  );
}
