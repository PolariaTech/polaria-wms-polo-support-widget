interface IconoTarjetaProps {
  trazos: readonly string[];
  tamano: number;
  grosor?: number;
  /** Gira el icono 180 grados (el pulgar de abajo). */
  girado?: boolean;
}

/** Icono decorativo de las tarjetas: trazo con el color del texto, sin relleno. */
export function IconoTarjeta({ trazos, tamano, grosor = 1.6, girado = false }: IconoTarjetaProps) {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={grosor}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <g transform={girado ? 'rotate(180 12 12)' : undefined}>
        {trazos.map((trazo) => (
          <path key={trazo} d={trazo} />
        ))}
      </g>
    </svg>
  );
}
