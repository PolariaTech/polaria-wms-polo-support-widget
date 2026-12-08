import { useEffect, useState } from 'react';

/** A partir de este tiempo de espera, la respuesta de polo ya es «larga» y se muestra la tarjeta de Polo. */
const MS_ESPERA_LARGA = 3000;

/**
 * True cuando `esperando` lleva 3000 ms seguidos en true. Al pasar a false
 * vuelve a false de inmediato y limpia el temporizador; una espera nueva cuenta desde cero.
 */
export function useEsperaLarga(esperando: boolean): boolean {
  const [larga, setLarga] = useState(false);

  useEffect(() => {
    if (!esperando) {
      setLarga(false);
      return undefined;
    }
    const temporizador = setTimeout(() => setLarga(true), MS_ESPERA_LARGA);
    return () => clearTimeout(temporizador);
  }, [esperando]);

  return esperando && larga;
}
