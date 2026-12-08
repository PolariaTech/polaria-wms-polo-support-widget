import { useEffect, useId, useRef, useSyncExternalStore, type RefObject } from 'react';
import duda from '../assets/duda-al-texto.svg?inline';
import { t } from '../i18n';
import { elementoConFoco } from '../lib/foco';
import { obtenerEstadoAlertas, responderDialogo, suscribirAlertas, type DialogoPolo } from '../lib/poloAlerts';

/** Elige el botón al que pasa el foco con Tab (`atras` = Shift+Tab). Sin nada enfocado, entra por el primero o el último. */
function siguienteFoco(enfocables: HTMLElement[], actual: number, atras: boolean): HTMLElement | undefined {
  const ultimo = enfocables.length - 1;
  if (atras) return actual <= 0 ? enfocables[ultimo] : enfocables[actual - 1];
  return actual < 0 || actual === ultimo ? enfocables[0] : enfocables[actual + 1];
}

/** Escape cierra con `false` y no llega a ChatModal (que minimiza con Escape); Tab y Shift+Tab no salen del diálogo. */
function useTeclado(tarjeta: RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    const alPresionar = (evento: globalThis.KeyboardEvent) => {
      if (evento.key === 'Escape') {
        evento.stopPropagation();
        responderDialogo(false);
        return;
      }
      if (evento.key !== 'Tab') return;
      const enfocables = Array.from(tarjeta.current?.querySelectorAll<HTMLElement>('button') ?? []);
      if (enfocables.length === 0) return;
      evento.preventDefault();
      const indice = enfocables.indexOf(elementoConFoco() as HTMLElement);
      siguienteFoco(enfocables, indice, evento.shiftKey)?.focus();
    };
    document.addEventListener('keydown', alPresionar, true);
    return () => document.removeEventListener('keydown', alPresionar, true);
  }, [tarjeta]);
}

/** Al abrirse, recuerda el elemento con foco; al cerrarse, se lo devuelve si sigue en el documento. */
function useFocoDeRetorno(): void {
  useEffect(() => {
    const previo = elementoConFoco();
    return () => {
      if (previo instanceof HTMLElement && previo.isConnected) previo.focus();
    };
  }, []);
}

interface DialogoAbiertoProps {
  dialogo: DialogoPolo;
}

/** Tarjeta del diálogo sobre un velo, dentro de la ventana del chat. Existe solo mientras hay un diálogo. */
function DialogoAbierto({ dialogo }: DialogoAbiertoProps) {
  const tituloId = useId();
  const textoId = useId();
  const tarjetaRef = useRef<HTMLDivElement>(null);
  const primarioRef = useRef<HTMLButtonElement>(null);
  useFocoDeRetorno();
  useTeclado(tarjetaRef);
  useEffect(() => {
    primarioRef.current?.focus();
  }, [dialogo]);

  return (
    <div className="polo-dialogo-velo">
      <div ref={tarjetaRef} role="alertdialog" aria-modal="true" aria-labelledby={tituloId} aria-describedby={textoId} className="polo-dialogo">
        <img src={duda} alt="" aria-hidden="true" className="polo-dialogo-ilustracion" />
        <p id={tituloId} className="polo-dialogo-titulo">
          {dialogo.titulo}
        </p>
        <p id={textoId} className="polo-dialogo-texto">
          {dialogo.texto}
        </p>
        <div className="polo-dialogo-acciones">
          {dialogo.tipo === 'confirmar' ? (
            <>
              <button ref={primarioRef} type="button" className="polo-dialogo-boton polo-dialogo-secundario" onClick={() => responderDialogo(false)}>
                {t('alertCancel')}
              </button>
              <button type="button" className="polo-dialogo-boton polo-dialogo-peligro" onClick={() => responderDialogo(true)}>
                {dialogo.accion}
              </button>
            </>
          ) : (
            <button ref={primarioRef} type="button" className="polo-dialogo-boton polo-dialogo-principal" onClick={() => responderDialogo(false)}>
              {t('alertGotIt')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Diálogo de Polo (alertas de sesión, cuota y confirmaciones). ChatModal la monta solo con polo, dentro de la ventana. */
export function PoloDialog() {
  const { dialogo } = useSyncExternalStore(suscribirAlertas, obtenerEstadoAlertas);
  return dialogo ? <DialogoAbierto dialogo={dialogo} /> : null;
}
