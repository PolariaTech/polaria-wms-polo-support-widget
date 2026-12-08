/**
 * MediaChip.tsx — Chip del archivo elegido en el backend polo: miniatura (solo
 * imagen), nombre, tamaño y un «×» para quitarlo. Mientras sube no se pinta:
 * lo sustituye la tarjeta de Polo (PoloCard).
 */
import type { KeyboardEvent } from 'react';
import type { SelectedMedia } from '../types';
import { t } from '../i18n';
import { formatFileSize } from '../lib/selectedMedia';

interface MediaChipProps {
  media: SelectedMedia;
  onRemove: () => void;
  onPreview: (src: string) => void;
}

function Miniatura({ media, onPreview }: { media: SelectedMedia; onPreview: (src: string) => void }) {
  const alTeclear = (evento: KeyboardEvent<HTMLImageElement>) => {
    if (evento.key !== 'Enter' && evento.key !== ' ') return;
    evento.preventDefault();
    onPreview(media.previewUrl);
  };
  return (
    <img
      src={media.previewUrl}
      className="w-[32px] h-[32px] rounded-[6px] object-cover shrink-0 cursor-pointer hover:opacity-80 transition-opacity focus:outline-none focus:ring-2 focus:ring-[#00E5CC] focus:ring-offset-2 focus:ring-offset-transparent"
      alt={t('previewAlt')}
      role="button"
      tabIndex={0}
      onClick={() => onPreview(media.previewUrl)}
      onKeyDown={alTeclear}
    />
  );
}

export function MediaChip({ media, onRemove, onPreview }: MediaChipProps) {
  return (
    <div className="mb-[8px]">
      <div className="flex items-center gap-[8px] bg-[rgba(0,229,204,0.06)] border border-[rgba(0,229,204,0.15)] rounded-[10px] px-[10px] py-[7px]">
        {media.tipo === 'image' && <Miniatura media={media} onPreview={onPreview} />}
        <span className="text-[11px] text-[rgba(248,248,246,0.6)] flex-1 min-w-0 truncate">{media.name}</span>
        <span className="text-[11px] text-[rgba(248,248,246,0.45)] shrink-0">{formatFileSize(media.file.size)}</span>
        <button
          type="button"
          onClick={onRemove}
          className="text-[rgba(248,248,246,0.35)] hover:text-[rgba(248,248,246,0.8)] transition-colors text-[18px] leading-none shrink-0 cursor-pointer"
          aria-label={t('removeFileAria')}
        >
          ×
        </button>
      </div>
    </div>
  );
}
