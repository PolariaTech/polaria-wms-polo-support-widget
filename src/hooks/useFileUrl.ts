/**
 * useFileUrl — URL de lectura de un mensaje de archivo.
 *
 * Si `content` es una URL (no una clave `media/…`), la devuelve sin petición.
 * Si es una clave, la resuelve con `resolveFileUrl`. `retry` vuelve a pedirla
 * y `fail` marca el archivo como error (el elemento no pudo reproducir la URL).
 * Las respuestas que llegan tras desmontar, tras cambiar `content` o tras un
 * `retry` se descartan.
 */
import { useEffect, useState } from 'react';
import { avisarFallo } from '../lib/avisarFallo';
import { resolveFileUrl, type FileLookup } from '../lib/archivosLectura';
import { isMediaKey } from '../lib/messageMedia';

export type FileUrlLookup = { estado: 'cargando' } | FileLookup;

interface FileUrlState {
  lookup: FileUrlLookup;
  retry: () => void;
  fail: () => void;
}

interface Resultado {
  clave: string;
  numero: number;
  lookup: FileLookup;
}

export function useFileUrl(content: string): FileUrlState {
  const esClave = isMediaKey(content);
  const [numero, setNumero] = useState(0);
  const [resultado, setResultado] = useState<Resultado | null>(null);

  useEffect(() => {
    if (!esClave) return;
    let vigente = true;
    resolveFileUrl(content)
      .then((lookup) => {
        if (vigente) setResultado({ clave: content, numero, lookup });
      })
      .catch((motivo: unknown) => {
        avisarFallo('[useFileUrl] no se pudo resolver el archivo')(motivo);
        if (vigente) setResultado({ clave: content, numero, lookup: { estado: 'error' } });
      });
    return () => {
      vigente = false;
    };
  }, [content, esClave, numero]);

  const retry = () => setNumero((actual) => actual + 1);
  const fail = () => setResultado({ clave: content, numero, lookup: { estado: 'error' } });

  if (!esClave) return { lookup: { estado: 'listo', url: content }, retry, fail };
  const vigenteResultado = resultado?.clave === content && resultado.numero === numero;
  const lookup: FileUrlLookup = vigenteResultado ? resultado.lookup : { estado: 'cargando' };
  return { lookup, retry, fail };
}
