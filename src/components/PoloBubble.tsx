import { useSyncExternalStore } from 'react';
import duda from '../assets/duda-al-texto.svg?inline';
import { t } from '../i18n';
import { obtenerEstadoAlertas, responderDialogo, suscribirAlertas } from '../lib/poloAlerts';

/**
 * Globo junto al botón de Polo cuando el chat está cerrado y hay un aviso informativo.
 * Va dentro de un `.polo` para que sus estilos cuelguen del mismo ámbito que el botón.
 * Su botón de cerrar responde `false`. Con el chat abierto, el aviso lo muestra PoloDialog.
 */
export function PoloBubble() {
  const { dialogo } = useSyncExternalStore(suscribirAlertas, obtenerEstadoAlertas);
  if (dialogo?.tipo !== 'info') return null;
  return (
    <div className="polo">
      <div role="alert" className="polo-globo">
        <img src={duda} alt="" aria-hidden="true" className="polo-globo-ilustracion" />
        <div className="polo-globo-cuerpo">
          <p className="polo-globo-titulo">{dialogo.titulo}</p>
          <p className="polo-globo-texto">{dialogo.texto}</p>
        </div>
        <button type="button" aria-label={t('alertDismiss')} title={t('alertDismiss')} className="polo-globo-cerrar" onClick={() => responderDialogo(false)}>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
    </div>
  );
}
