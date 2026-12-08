import { t } from '../i18n';

interface MicButtonProps {
  disabled: boolean;
  onClick: () => void;
}

/** Botón del micrófono del campo de polo: inicia el dictado. El que lo muestra decide si hay dictado disponible. */
export function MicButton({ disabled, onClick }: MicButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={t('dictationStart')}
      title={t('dictationStart')}
      className="polo-micro"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <rect x="9" y="3.5" width="6" height="11" rx="3" />
        <path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3" />
      </svg>
    </button>
  );
}
