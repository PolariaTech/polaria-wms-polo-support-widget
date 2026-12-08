import { t } from '../i18n';

interface AttachImageButtonProps {
  onClick: () => void;
}

/** Botón de adjuntar imagen del modo n8n: abre el selector de imágenes. */
export function AttachImageButton({ onClick }: AttachImageButtonProps) {
  return (
    <button
      onClick={onClick}
      className="rounded-[8px] w-[28px] h-[28px] flex items-center justify-center hover:bg-white/5 text-white/40 hover:text-white/70 transition-colors focus:outline-none focus:ring-2 focus:ring-[#00E5CC] focus:ring-offset-2 focus:ring-offset-transparent shrink-0 cursor-pointer"
      aria-label={t('attachImageAria')}
    >
      <svg className="w-[14px] h-[14px]" fill="none" viewBox="0 0 14 14">
        <path
          d="M2.33363 9.91638V11.0836C2.33363 11.393 2.45651 11.6896 2.67525 11.9084C2.89399 12.1271 3.19066 12.25 3.5 12.25H10.5C10.8093 12.25 11.106 12.1271 11.3248 11.9084C11.5435 11.6896 11.6664 11.393 11.6664 11.0836V9.91638"
          stroke="#F8F8F6" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.4" strokeWidth="1.225"
        />
        <path d="M9.33362 4.66638L7 2.33363L4.66638 4.66638" stroke="#F8F8F6" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.4" strokeWidth="1.225" />
        <path d="M7 2.33363V9.33363" stroke="#F8F8F6" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.4" strokeWidth="1.225" />
      </svg>
    </button>
  );
}
