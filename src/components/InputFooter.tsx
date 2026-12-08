import { useRef, useState } from 'react';
import type { ChangeEvent, ClipboardEvent, KeyboardEvent, MutableRefObject } from 'react';
import type { SelectedImage, SelectedMedia } from '../types';
import { IMAGE_VALIDATION, MAX_MESSAGE_LENGTH, isAllowedImageType } from '../config';
import { useAutoGrowTextarea } from '../hooks/useAutoGrowTextarea';
import {
  confirmDestructiveAction,
  showImageContentMismatchError,
  showImageTooLargeError,
  showImageTypeError,
} from '../lib/alerts';
import { avisarFallo } from '../lib/avisarFallo';
import { getBackendConfig } from '../lib/backendConfig';
import { readFileSignature, sniffImageMimeType } from '../lib/fileSignature';
import { imagenPegada } from '../lib/imagenPegada';
import { t } from '../i18n';
import { AttachImageButton } from './AttachImageButton';
import { ImageChip } from './ImageChip';
import { PoloComposer } from './PoloComposer';
import { SendButton } from './SendButton';

/** Archivo de medios del campo (backend polo) y las acciones que el padre ejecuta sobre él. */
export interface FooterMedia {
  selected: SelectedMedia | null;
  progress: number | null;
  onSelected: (media: SelectedMedia) => void;
  onRemoved: () => void;
  onCancel: () => void;
}

interface InputFooterProps {
  selectedImage: SelectedImage | null;
  onImageSelected: (image: SelectedImage) => void;
  onImageRemoved: () => void;
  onPreviewClick: (src: string) => void;
  onSend: (text: string) => void;
  isSending: boolean;
  media: FooterMedia;
  /** Texto del borrador fuera del campo: sobrevive al remonte del footer. */
  draftRef: MutableRefObject<string>;
  /** Solo polo: avisa si el dictado está escuchando (el encabezado lo muestra). */
  onEscuchandoChange?: (escuchando: boolean) => void;
}

interface CampoN8nProps {
  selectedImage: SelectedImage | null;
  onImageSelected: (image: SelectedImage) => void;
  onImageRemoved: () => void;
  onPreviewClick: (src: string) => void;
  onSend: (text: string) => void;
  isSending: boolean;
  draftRef: MutableRefObject<string>;
}

function readImageFile(file: File, onLoaded: (image: SelectedImage) => void) {
  const reader = new FileReader();
  reader.onload = (ev) => {
    const data = ev.target?.result;
    if (typeof data !== 'string') return;
    onLoaded({ data, name: file.name, type: file.type });
  };
  reader.readAsDataURL(file);
}

/** Valida una imagen del modo n8n (tipo, tamaño y magic bytes) y avisa del motivo si no pasa. */
async function imagenValida(file: File): Promise<boolean> {
  if (file.size > IMAGE_VALIDATION.MAX_FILE_SIZE) {
    await showImageTooLargeError(file.size);
    return false;
  }
  if (!isAllowedImageType(file.type)) {
    await showImageTypeError(file.type);
    return false;
  }
  // `file.type` viene de la extensión; los magic bytes confirman el contenido real.
  const firma = await readFileSignature(file).catch(() => null);
  if (!firma || !sniffImageMimeType(firma)) {
    await showImageContentMismatchError(file.name);
    return false;
  }
  return true;
}

interface ImagenN8nArgs {
  selectedImage: SelectedImage | null;
  onImageSelected: (image: SelectedImage) => void;
  onImageRemoved: () => void;
}

/** Imagen del campo de n8n: el selector, la validación y el «×». */
function useImagenN8n({ selectedImage, onImageSelected, onImageRemoved }: ImagenN8nArgs) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  // Espejo síncrono de `selectedImage`: el pegado puede disparar varias veces
  // antes de que React refleje el estado ya confirmado en el diálogo.
  const selectedImageRef = useRef(selectedImage);
  selectedImageRef.current = selectedImage;

  const handleFile = async (file: File) => {
    if (selectedImageRef.current) {
      const confirmed = await confirmDestructiveAction(
        t('confirmReplaceImageTitle'),
        t('confirmReplaceImageText'),
        t('confirmReplaceImageConfirm'),
      );
      if (!confirmed) return;
    }
    if (await imagenValida(file)) readImageFile(file, onImageSelected);
  };

  const handleFileInputChange = (evento: ChangeEvent<HTMLInputElement>) => {
    const file = evento.target.files?.[0];
    if (file) handleFile(file).catch(avisarFallo('[InputFooter] no se pudo adjuntar la imagen'));
  };

  const handleRemoveImage = () => {
    onImageRemoved();
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return { fileInputRef, handleFile, handleFileInputChange, handleRemoveImage };
}

/** Texto, pegado y envío del campo de n8n. */
function useCampoN8n(props: CampoN8nProps) {
  const { isSending, onSend, draftRef } = props;
  const [text, setText] = useState('');
  const textareaRef = useAutoGrowTextarea(text);
  const imagen = useImagenN8n(props);

  const cambiarTexto = (valor: string) => {
    setText(valor);
    draftRef.current = valor;
  };

  const handlePaste = (evento: ClipboardEvent<HTMLTextAreaElement>) => {
    const archivo = imagenPegada(evento.clipboardData?.items);
    if (!archivo) return;
    evento.preventDefault();
    imagen.handleFile(archivo).catch(avisarFallo('[InputFooter] no se pudo adjuntar la imagen'));
  };

  const handleSend = () => {
    if (isSending) return;
    const toSend = text;
    cambiarTexto('');
    onSend(toSend);
  };

  const handleKeyDown = (evento: KeyboardEvent<HTMLTextAreaElement>) => {
    if (evento.key === 'Enter' && !evento.shiftKey) {
      evento.preventDefault();
      if (!isSending) handleSend();
    }
  };

  return { text, textareaRef, cambiarTexto, handlePaste, handleSend, handleKeyDown, imagen };
}

/** Campo del backend n8n: adjunta imágenes con el botón y envía el texto. */
function CampoN8n(props: CampoN8nProps) {
  const { selectedImage, onPreviewClick, isSending } = props;
  const campo = useCampoN8n(props);
  const { imagen } = campo;
  return (
    <>
      <input
        ref={imagen.fileInputRef}
        type="file"
        accept={IMAGE_VALIDATION.ALLOWED_TYPES.join(',')}
        className="hidden"
        onChange={imagen.handleFileInputChange}
      />

      {selectedImage && <ImageChip image={selectedImage} onPreview={onPreviewClick} onRemove={imagen.handleRemoveImage} />}

      <div className="bg-[rgba(248,248,246,0.04)] border border-[rgba(0,229,204,0.15)] rounded-[14px] flex gap-[8px] items-end px-[13px] py-[9px] w-full">
        <AttachImageButton onClick={() => imagen.fileInputRef.current?.click()} />

        <textarea
          ref={campo.textareaRef}
          rows={1}
          value={campo.text}
          onChange={(evento) => campo.cambiarTexto(evento.target.value)}
          onKeyDown={campo.handleKeyDown}
          onPaste={campo.handlePaste}
          disabled={isSending}
          placeholder={t('messagePlaceholder')}
          aria-label={t('messageAriaLabel')}
          maxLength={MAX_MESSAGE_LENGTH}
          className="bg-transparent text-[13px] leading-[19px] text-[#f8f8f6] placeholder-[rgba(248,248,246,0.3)] w-full outline-none border-none resize-none min-h-[24px] max-h-[120px] overflow-y-auto flex-1 focus:ring-0 disabled:opacity-50"
        />
        <SendButton isSending={isSending} onClick={campo.handleSend} />
      </div>
    </>
  );
}

export function InputFooter({
  selectedImage,
  onImageSelected,
  onImageRemoved,
  onPreviewClick,
  onSend,
  isSending,
  media,
  draftRef,
  onEscuchandoChange,
}: InputFooterProps) {
  const polo = getBackendConfig().backend === 'polo';
  return (
    <div className={polo ? 'polo-pie w-full shrink-0' : 'w-full border-t border-[rgba(0,229,204,0.08)] pb-[12px] pt-[8px] px-[12px] shrink-0'}>
      <div className={polo ? 'polo-pie-caja' : 'max-w-[640px] mx-auto'}>
        {polo ? (
          <PoloComposer
            isSending={isSending}
            media={media}
            draftRef={draftRef}
            onSend={onSend}
            onPreviewClick={onPreviewClick}
            onEscuchandoChange={onEscuchandoChange}
          />
        ) : (
          <CampoN8n
            selectedImage={selectedImage}
            onImageSelected={onImageSelected}
            onImageRemoved={onImageRemoved}
            onPreviewClick={onPreviewClick}
            onSend={onSend}
            isSending={isSending}
            draftRef={draftRef}
          />
        )}
      </div>
    </div>
  );
}
