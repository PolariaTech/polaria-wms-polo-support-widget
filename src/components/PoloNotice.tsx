import type { ReactNode } from 'react';
import duda from '../assets/duda-al-texto.svg?inline';

interface PoloNoticeProps {
  children: ReactNode;
  /** Por defecto se anuncia como alerta. En la lista de mensajes va en `false`: si no, leer el historial lo anunciaría entero. */
  anunciar?: boolean;
  className?: string;
}

/** Aviso de error del campo de polo: tarjeta con Polo con duda mirando al texto. Se anuncia como alerta salvo que `anunciar` sea `false`. */
export function PoloNotice({ children, anunciar = true, className }: PoloNoticeProps) {
  const clase = className ? `polo-aviso ${className}` : 'polo-aviso';
  return (
    <div role={anunciar ? 'alert' : undefined} className={clase}>
      <img src={duda} alt="" aria-hidden="true" className="polo-aviso-ilustracion" />
      <div>{children}</div>
    </div>
  );
}
