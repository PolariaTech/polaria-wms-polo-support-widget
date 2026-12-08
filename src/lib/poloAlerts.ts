/**
 * poloAlerts.ts — Almacén de los avisos de Polo, sin React.
 *
 * Hay un diálogo a la vez y un aviso bajo el campo. PoloDialog, PoloBubble y
 * PoloComposer lo leen con useSyncExternalStore: `obtenerEstadoAlertas` da una
 * referencia estable hasta el siguiente cambio.
 */

export type DialogoPolo =
  | { tipo: 'info'; titulo: string; texto: string }
  | { tipo: 'confirmar'; titulo: string; texto: string; accion: string };

interface EstadoAlertasPolo {
  dialogo: DialogoPolo | null;
  aviso: string | null;
}

type Oyente = () => void;

let estado: EstadoAlertasPolo = { dialogo: null, aviso: null };
let resolverPendiente: ((aceptado: boolean) => void) | null = null;
const oyentes = new Set<Oyente>();

function cambiar(siguiente: EstadoAlertasPolo): void {
  estado = siguiente;
  for (const oyente of oyentes) oyente();
}

/** Resuelve la confirmación pendiente, si la hay, y la deja sin resolver. */
function cerrarPendiente(aceptado: boolean): void {
  const resolver = resolverPendiente;
  resolverPendiente = null;
  resolver?.(aceptado);
}

export function obtenerEstadoAlertas(): EstadoAlertasPolo {
  return estado;
}

export function suscribirAlertas(oyente: Oyente): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

/** Muestra un diálogo informativo. Si había una confirmación pendiente, la resuelve en false. */
export function mostrarDialogoInfo(titulo: string, texto: string): void {
  cerrarPendiente(false);
  cambiar({ ...estado, dialogo: { tipo: 'info', titulo, texto } });
}

/** Pide confirmación. Si había otro diálogo, lo reemplaza; una confirmación anterior se resuelve en false. */
export function pedirConfirmacion(titulo: string, texto: string, accion: string): Promise<boolean> {
  cerrarPendiente(false);
  return new Promise<boolean>((resolver) => {
    resolverPendiente = resolver;
    cambiar({ ...estado, dialogo: { tipo: 'confirmar', titulo, texto, accion } });
  });
}

/** Cierra el diálogo actual. En una confirmación, `aceptado` es la respuesta; en un aviso informativo no cambia nada. */
export function responderDialogo(aceptado: boolean): void {
  if (estado.dialogo === null) return;
  cerrarPendiente(aceptado);
  cambiar({ ...estado, dialogo: null });
}

export function mostrarAviso(texto: string): void {
  cambiar({ ...estado, aviso: texto });
}

export function quitarAviso(): void {
  if (estado.aviso !== null) cambiar({ ...estado, aviso: null });
}
