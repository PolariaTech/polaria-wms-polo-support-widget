/**
 * MediaContent — Cuerpo de un mensaje de archivo enviado (imagen o video)
 * más su pie. La URL sale de `useFileUrl`: mientras carga, la preparación (con
 * polo, solo texto; con n8n, la animación de Polo); si el archivo caducó, un
 * aviso; si falla, un botón para reintentar (con polo, dentro del aviso).
 */
import type { KeyboardEvent } from 'react';
import { useFileUrl, type FileUrlLookup } from '../hooks/useFileUrl';
import { esPolo } from '../lib/backendConfig';
import { isMediaKey } from '../lib/messageMedia';
import { parseInline } from '../lib/parseRichContent';
import { InlineText } from './rich/InlineText';
import { PoloNotice } from './PoloNotice';
import { PoloWorking } from './PoloWorking';
import { t } from '../i18n';

type MediaTipo = 'image' | 'video';

interface MediaContentProps {
  tipo: MediaTipo;
  content: string;
  caption?: string;
  onImageClick?: (src: string) => void;
}

interface CuerpoProps {
  tipo: MediaTipo;
  lookup: FileUrlLookup;
  caption?: string;
  alFallar: (() => void) | undefined;
  onImageClick?: (src: string) => void;
  onReintentar: () => void;
}

export function MediaContent({ tipo, content, caption, onImageClick }: MediaContentProps) {
  const { lookup, retry, fail } = useFileUrl(content);
  return (
    <>
      <CuerpoArchivo
        tipo={tipo}
        lookup={lookup}
        caption={caption}
        alFallar={isMediaKey(content) ? fail : undefined}
        onImageClick={onImageClick}
        onReintentar={retry}
      />
      {caption?.trim() ? <Pie caption={caption} /> : null}
    </>
  );
}

function CuerpoArchivo({ tipo, lookup, caption, alFallar, onImageClick, onReintentar }: CuerpoProps) {
  if (lookup.estado === 'cargando') return <Preparando />;
  if (lookup.estado === 'vencido') return <AvisoVencido />;
  if (lookup.estado === 'error') return <Reintentar onReintentar={onReintentar} />;
  return (
    <ArchivoListo
      tipo={tipo}
      url={lookup.url}
      caption={caption}
      alFallar={alFallar}
      onImageClick={onImageClick}
    />
  );
}

/** Con polo, solo el texto de la preparación (sin imagen ni animación); con n8n, la animación de siempre. */
function Preparando() {
  if (esPolo()) {
    return (
      <div aria-busy="true" className="polo-preparando">
        {t('filePreparing')}
      </div>
    );
  }
  return (
    <div aria-busy="true">
      <PoloWorking width={56} label={t('fileLoading')} />
    </div>
  );
}

/** Con polo, el botón va dentro del aviso; el aviso no se anuncia porque está en la lista de mensajes. */
function Reintentar({ onReintentar }: { onReintentar: () => void }) {
  const boton = (
    <button
      type="button"
      onClick={onReintentar}
      className="text-[12px] leading-none px-[8px] py-[5px] rounded-[8px] text-[#F8F8F6] hover:bg-white/5 transition-colors cursor-pointer"
    >
      {t('fileRetry')}
    </button>
  );
  if (!esPolo()) return boton;
  return (
    <PoloNotice anunciar={false} className="polo-aviso-lista">
      <div className="polo-aviso-apilado">
        <span>{t('fileLoadFailed')}</span>
        {boton}
      </div>
    </PoloNotice>
  );
}

interface ArchivoListoProps {
  tipo: MediaTipo;
  url: string;
  caption?: string;
  alFallar: (() => void) | undefined;
  onImageClick?: (src: string) => void;
}

function ArchivoListo({ tipo, url, caption, alFallar, onImageClick }: ArchivoListoProps) {
  if (tipo === 'video') {
    return (
      <video
        controls
        preload="metadata"
        aria-label={t('sentVideoAria')}
        className="max-w-full max-h-[180px] rounded-[8px] block"
        src={url}
        onError={alFallar}
      />
    );
  }
  return <Imagen url={url} caption={caption} alFallar={alFallar} onImageClick={onImageClick} />;
}

function Imagen({ url, caption, alFallar, onImageClick }: Omit<ArchivoListoProps, 'tipo'>) {
  const alTeclear = (evento: KeyboardEvent<HTMLImageElement>) => {
    if (evento.key === 'Enter' || evento.key === ' ') {
      evento.preventDefault();
      onImageClick?.(url);
    }
  };
  // `src` se asigna vía atributo JSX normal, nunca interpolado en un string de
  // innerHTML — la URL puede venir de la respuesta de Cloudinary, no solo de
  // input local.
  return (
    <img
      className="chat-image max-w-full rounded-[8px] max-h-[180px] object-contain block cursor-pointer hover:opacity-90 transition-opacity focus:outline-none focus:ring-2 focus:ring-[#00E5CC] focus:ring-offset-2 focus:ring-offset-transparent"
      src={url}
      alt={caption?.trim() || t('sentImageAlt')}
      role="button"
      tabIndex={0}
      onClick={() => onImageClick?.(url)}
      onKeyDown={alTeclear}
      onError={alFallar}
    />
  );
}

function AvisoVencido() {
  if (esPolo()) {
    return (
      <PoloNotice anunciar={false} className="polo-aviso-lista">
        {t('fileUnavailable')}
      </PoloNotice>
    );
  }
  return (
    <div className="flex items-center gap-[6px] text-[12px] text-[rgba(248,248,246,0.6)]">
      <svg className="w-[16px] h-[16px] shrink-0" fill="none" viewBox="0 0 16 16" aria-hidden="true">
        <path d="M3 2.5h6.5L13 6v7.5H3z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M2 14L14 2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
      <span>{t('fileUnavailable')}</span>
    </div>
  );
}

function Pie({ caption }: { caption: string }) {
  return (
    <p className="chat-msg-text leading-[19px] text-[rgba(248,248,246,0.92)] whitespace-pre-wrap break-words px-[5px] pt-[8px]">
      <InlineText nodes={parseInline(caption)} />
    </p>
  );
}
