import isotipo from '../assets/isotipo-71.svg?inline';

interface PoloAvatarProps {
  /** Lado en píxeles; el radio es el 32 % del lado, como en la maqueta, salvo que se indique otro. */
  tamano: number;
  radio?: string;
}

/** Isotipo de Polo como avatar. Es decorativo: alt vacío y aria-hidden. */
export function PoloAvatar({ tamano, radio = '32%' }: PoloAvatarProps) {
  return (
    <img
      src={isotipo}
      alt=""
      aria-hidden="true"
      width={tamano}
      height={tamano}
      className="block shrink-0"
      style={{ borderRadius: radio }}
    />
  );
}
