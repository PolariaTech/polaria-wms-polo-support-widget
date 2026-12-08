import type { SelectedImage } from '../types';
import { t } from '../i18n';

interface ImageChipProps {
  image: SelectedImage;
  onPreview: (src: string) => void;
  onRemove: () => void;
}

/** Vista previa de la imagen elegida en el modo n8n, con «×» para quitarla. */
export function ImageChip({ image, onPreview, onRemove }: ImageChipProps) {
  return (
    <div className="mb-[8px]">
      <div className="flex items-center gap-[8px] bg-[rgba(0,229,204,0.06)] border border-[rgba(0,229,204,0.15)] rounded-[10px] px-[10px] py-[7px]">
        <img
          src={image.data}
          className="w-[32px] h-[32px] rounded-[6px] object-cover shrink-0 cursor-pointer hover:opacity-80 transition-opacity focus:outline-none focus:ring-2 focus:ring-[#00E5CC] focus:ring-offset-2 focus:ring-offset-transparent"
          alt={t('previewAlt')}
          role="button"
          tabIndex={0}
          onClick={() => onPreview(image.data)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onPreview(image.data);
            }
          }}
        />
        <span className="text-[11px] text-[rgba(248,248,246,0.6)] flex-1 truncate">{image.name}</span>
        <button
          onClick={onRemove}
          className="text-[rgba(248,248,246,0.35)] hover:text-[rgba(248,248,246,0.8)] transition-colors text-[18px] leading-none shrink-0 cursor-pointer"
          aria-label={t('removeImageAria')}
        >
          ×
        </button>
      </div>
    </div>
  );
}
