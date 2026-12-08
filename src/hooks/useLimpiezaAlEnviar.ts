import { useEffect, useRef } from 'react';

/** Si el archivo sale porque se envió, el texto ya se mandó: se vacía. Si se quitó con «×», se conserva. */
export function useLimpiezaAlEnviar(hayArchivo: boolean, isSending: boolean, vaciar: () => void): void {
  const teniaArchivo = useRef(hayArchivo);
  useEffect(() => {
    const salioEnviando = teniaArchivo.current && !hayArchivo && isSending;
    teniaArchivo.current = hayArchivo;
    if (salioEnviando) vaciar();
  }, [hayArchivo, isSending, vaciar]);
}
