import { useLayoutEffect, useState } from 'react';

interface Presencia {
  montado: boolean;
  saliendo: boolean;
}

const MONTADO: Presencia = { montado: true, saliendo: false };
const SALIENDO: Presencia = { montado: true, saliendo: true };
const FUERA: Presencia = { montado: false, saliendo: false };

/**
 * Mantiene un elemento montado durante `milisegundos` después de ocultarlo, con
 * `saliendo` true mientras dura la salida. Con 0 desmonta de inmediato.
 * Si vuelve a ser visible durante la salida, cancela el temporizador.
 */
export function usePresencia(visible: boolean, milisegundos: number): Presencia {
  const [estado, setEstado] = useState<Presencia>(visible ? MONTADO : FUERA);

  // Layout effect: el cambio de estado se aplica antes de pintar, así la salida no se ve un frame sin la clase.
  useLayoutEffect(() => {
    if (visible) {
      setEstado(MONTADO);
      return;
    }
    if (milisegundos <= 0) {
      setEstado(FUERA);
      return;
    }
    // Una salida solo arranca si el elemento estaba montado; si nunca lo estuvo, el temporizador no cambia nada.
    setEstado((previo) => (previo.montado ? SALIENDO : previo));
    const temporizador = window.setTimeout(() => setEstado(FUERA), milisegundos);
    return () => window.clearTimeout(temporizador);
  }, [visible, milisegundos]);

  return visible ? MONTADO : estado;
}
