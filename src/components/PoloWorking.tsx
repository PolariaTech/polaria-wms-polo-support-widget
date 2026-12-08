import poloWorkingSvg from '../assets/polo-working-planta.svg?inline';

interface PoloWorkingProps {
  label: string;
  width: number;
  showLabel?: boolean;
}

/**
 * Polo trabajando (SVG animado de la marca). La imagen es decorativa; el texto
 * va en un span, oculto para lectores de pantalla salvo que `showLabel` lo pida.
 */
export function PoloWorking({ label, width, showLabel = false }: PoloWorkingProps) {
  const height = Math.round((width * 200) / 270);
  return (
    <>
      <img src={poloWorkingSvg} alt="" aria-hidden="true" width={width} height={height} className="block shrink-0" />
      <span className={showLabel ? 'text-[12px] text-[#F8F8F6]' : 'sr-only'}>{label}</span>
    </>
  );
}
