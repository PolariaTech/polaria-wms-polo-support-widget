import cargadorSvg from '../assets/cargador-sin-fondo.svg?inline';
import plantaSvg from '../assets/planta-sin-fondo.svg?inline';
import { t } from '../i18n';

interface EsperaProps {
  modo: 'espera';
}

interface SubidaProps {
  modo: 'subida';
  nombre: string;
  progress: number | null;
  onCancel: () => void;
}

export type PoloCardProps = EsperaProps | SubidaProps;

/** Barra de avance. Sin porcentaje conocido no lleva `aria-valuenow`. */
function BarraAvance({ nombre, porcentaje }: { nombre: string; porcentaje: number | null }) {
  return (
    <div
      role="progressbar"
      aria-label={t('uploadProgressAria', { fileName: nombre })}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={porcentaje ?? undefined}
      className="polo-tarjeta-barra"
    >
      <div className="polo-tarjeta-barra-relleno" style={{ width: `${porcentaje ?? 0}%` }} />
    </div>
  );
}

/** Nombre del archivo truncado con elipsis y, si se conoce, el porcentaje; la barra y Cancelar debajo. */
function Subida({ nombre, progress, onCancel }: Omit<SubidaProps, 'modo'>) {
  const porcentaje = progress === null ? null : Math.round(progress * 100);
  return (
    <>
      <p className="polo-tarjeta-archivo">
        <span className="polo-tarjeta-nombre">{nombre}</span>
        {porcentaje !== null && <span className="polo-tarjeta-porcentaje">{` · ${porcentaje} %`}</span>}
      </p>
      <div className="polo-tarjeta-fila">
        <BarraAvance nombre={nombre} porcentaje={porcentaje} />
        <button type="button" onClick={onCancel} className="polo-tarjeta-cancelar" aria-label={t('uploadCancel')} title={t('uploadCancel')}>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </>
  );
}

/**
 * Tarjeta de Polo sobre los mensajes (solo polo; la coloca ChatModal fuera del scroll).
 * Subida: escena del cargador, nombre, avance y Cancelar. Espera: escena de la planta y título.
 * La escena es decorativa; el título anuncia el estado.
 */
export function PoloCard(props: PoloCardProps) {
  return (
    <div role="status" className="polo-tarjeta">
      <img src={props.modo === 'subida' ? cargadorSvg : plantaSvg} alt="" aria-hidden="true" width={84} className="polo-tarjeta-escena" />
      <p className="polo-tarjeta-titulo">{t('poloWorking')}</p>
      {props.modo === 'subida' && <Subida nombre={props.nombre} progress={props.progress} onCancel={props.onCancel} />}
    </div>
  );
}
