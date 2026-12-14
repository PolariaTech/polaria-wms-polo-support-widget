import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, UIEvent } from 'react';
import { t } from '../i18n';

interface DictationPanelProps {
  confirmado: string;
  provisional: string;
  onListo: () => void;
  onCancelar: () => void;
}

const TOTAL_ONDAS = 28;

/** Retardo y duración fijos de cada barra de las ondas (decorativas, no miden el volumen). */
function estiloOnda(indice: number): CSSProperties {
  return {
    animationDelay: `${-((indice * 0.137) % 1.1)}s`,
    animationDuration: `${0.7 + ((indice * 7) % 11) / 14}s`,
  };
}

function Ondas() {
  return (
    <div className="polo-ondas" aria-hidden="true">
      {Array.from(Array(TOTAL_ONDAS).keys(), (indice) => (
        <i key={indice} style={estiloOnda(indice)} />
      ))}
    </div>
  );
}

function TextoDictado({ confirmado, provisional }: { confirmado: string; provisional: string }) {
  const textoRef = useRef<HTMLDivElement | null>(null);
  const [conSobra, setConSobra] = useState(false);

  // El texto sigue a lo último que se dice.
  useEffect(() => {
    const elementoTexto = textoRef.current;
    if (elementoTexto) elementoTexto.scrollTop = elementoTexto.scrollHeight;
  }, [confirmado, provisional]);

  const alDesplazar = (evento: UIEvent<HTMLDivElement>) => {
    setConSobra(evento.currentTarget.scrollTop > 0);
  };

  return (
    <div
      ref={textoRef}
      aria-live="polite"
      onScroll={alDesplazar}
      className={conSobra ? 'polo-dictado-texto polo-sobra' : 'polo-dictado-texto'}
    >
      <span>{confirmado}</span>
      {provisional && (
        <span className="polo-prov">
          {confirmado ? ' ' : ''}
          {provisional}
        </span>
      )}
      <span className="polo-cursor" aria-hidden="true" />
    </div>
  );
}

/** Panel de la escucha: sustituye al campo mientras el dictado está activo. Sin Polo. */
export function DictationPanel({ confirmado, provisional, onListo, onCancelar }: DictationPanelProps) {
  const listoRef = useRef<HTMLButtonElement | null>(null);

  // Al abrirse, el foco va a «Listo».
  useEffect(() => {
    listoRef.current?.focus();
  }, []);

  return (
    <div className="polo-escucha">
      <div className="polo-escucha-caja">
        <div className="polo-escucha-dentro">
          <TextoDictado confirmado={confirmado} provisional={provisional} />
          <div className="polo-pie-dictado">
            <button type="button" onClick={onCancelar} aria-label={t('dictationCancel')} className="polo-cancelar-dictado">
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
            <Ondas />
            <button ref={listoRef} type="button" onClick={onListo} className="polo-listo">
              {t('dictationDone')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
