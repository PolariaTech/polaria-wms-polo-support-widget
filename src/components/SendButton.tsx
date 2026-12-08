import { t } from '../i18n';
import { esPolo } from '../lib/backendConfig';

const CLASE_ENVIAR =
  'bg-[rgba(0,229,204,0.15)] border border-[rgba(0,229,204,0.3)] rounded-[10px] w-[28px] h-[28px] flex items-center justify-center hover:bg-[rgba(0,229,204,0.28)] transition-colors focus:outline-none focus:ring-2 focus:ring-[#00E5CC] focus:ring-offset-2 focus:ring-offset-transparent shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-[rgba(0,229,204,0.15)]';

/** Con polo el estilo está en poloCampo.css: esta clase no lleva utilidades de Tailwind que lo pisen. */
const CLASE_ENVIAR_POLO = 'polo-enviar';

interface SendButtonProps {
  isSending: boolean;
  onClick: () => void;
}

/** Spinner: con polo toma el color del texto del botón (oscuro); con n8n, el turquesa de siempre. */
function Spinner({ polo }: { polo: boolean }) {
  const trazo = polo ? 'currentColor' : '#00E5CC';
  return (
    <svg className={polo ? 'animate-spin' : 'w-[14px] h-[14px] animate-spin'} fill="none" viewBox="0 0 14 14">
      <circle cx="7" cy="7" r="5.5" stroke={trazo} strokeOpacity="0.2" strokeWidth="1.5" />
      <path d="M12.5 7A5.5 5.5 0 007 1.5" stroke={trazo} strokeLinecap="round" strokeWidth="1.5" />
    </svg>
  );
}

/** Flecha de la maqueta, con polo. */
function FlechaPolo() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h13M12 5.5l6.5 6.5-6.5 6.5" />
    </svg>
  );
}

/** Avión de papel de n8n. */
function AvionN8n() {
  return (
    <svg className="w-[14px] h-[14px]" fill="none" viewBox="0 0 14 14">
      <path
        d="M7.41941 11.0689C7.43881 11.1172 7.47252 11.1584 7.51602 11.1871C7.55953 11.2157 7.61075 11.2303 7.6628 11.229C7.71486 11.2277 7.76527 11.2104 7.80725 11.1796C7.84923 11.1488 7.88078 11.1059 7.89768 11.0567L11.2154 1.35873C11.2318 1.31351 11.2348 1.26456 11.2244 1.21762C11.2139 1.1707 11.1903 1.12771 11.1563 1.09371C11.1223 1.0597 11.0793 1.0361 11.0324 1.02563C10.9855 1.01517 10.9365 1.01828 10.8913 1.03462L1.19335 4.35232C1.1441 4.36922 1.10119 4.40077 1.07038 4.44275C1.03958 4.48473 1.02235 4.53514 1.02102 4.5872C1.01968 4.63925 1.0343 4.69047 1.06292 4.73398C1.09154 4.77748 1.13278 4.8112 1.1811 4.83059L5.22871 6.45371C5.35666 6.50493 5.47292 6.58155 5.57047 6.67892C5.66801 6.77629 5.74483 6.89241 5.79629 7.02027L7.41941 11.0689Z"
        stroke="#00E5CC"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.1375"
      />
      <path d="M11.1547 1.09587L5.57069 6.67931" stroke="#00E5CC" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.1375" />
    </svg>
  );
}

function Icono({ isSending, polo }: { isSending: boolean; polo: boolean }) {
  if (isSending) return <Spinner polo={polo} />;
  return polo ? <FlechaPolo /> : <AvionN8n />;
}

/** Botón de enviar del campo; mientras se envía muestra un spinner. */
export function SendButton({ isSending, onClick }: SendButtonProps) {
  const polo = esPolo();
  return (
    <button
      onClick={onClick}
      disabled={isSending}
      className={polo ? CLASE_ENVIAR_POLO : CLASE_ENVIAR}
      aria-label={t('sendMessageAria')}
    >
      <Icono isSending={isSending} polo={polo} />
    </button>
  );
}
