import calma from '../assets/calma.svg?inline';
import { t } from '../i18n';

/**
 * Polo en calma, sin movimiento, con el saludo como texto real (no dentro de la imagen).
 * La imagen puede encogerse si el panel pierde altura (al escuchar); los textos no.
 */
export function PoloGreeting() {
  return (
    <div className="flex min-h-0 flex-col items-center justify-center gap-[12px] text-center px-[24px] py-[8px]">
      <img
        src={calma}
        alt=""
        aria-hidden="true"
        width={104}
        className="block h-[104px] min-h-[40px] shrink object-contain"
      />
      <div className="flex shrink-0 flex-col items-center gap-[4px]">
        <p className="shrink-0 text-[19px] font-semibold leading-[1.45] text-[#F8F8F6]">{t('greetingTitle')}</p>
        <p className="shrink-0 max-w-[26ch] text-[13px] leading-[1.55] text-[rgba(248,248,246,0.58)]">
          {t('greetingQuestion')}
        </p>
      </div>
    </div>
  );
}
