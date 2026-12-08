import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ChangeEvent, ClipboardEvent, KeyboardEvent, MutableRefObject, RefObject } from 'react';
import { MAX_MESSAGE_LENGTH } from '../config';
import { useAutoGrowTextarea } from '../hooks/useAutoGrowTextarea';
import { useDictado, type DictadoError } from '../hooks/useDictado';
import { useLimpiezaAlEnviar } from '../hooks/useLimpiezaAlEnviar';
import { useMediaPicker } from '../hooks/useMediaPicker';
import { t } from '../i18n';
import { avisarFallo } from '../lib/avisarFallo';
import { imagenPegada } from '../lib/imagenPegada';
import { obtenerEstadoAlertas, quitarAviso, suscribirAlertas } from '../lib/poloAlerts';
import { AttachMenu } from './AttachMenu';
import { DictationPanel } from './DictationPanel';
import type { FooterMedia } from './InputFooter';
import { MediaChip } from './MediaChip';
import { MicButton } from './MicButton';
import { PoloNotice } from './PoloNotice';
import { SendButton } from './SendButton';

interface PoloComposerProps {
  isSending: boolean;
  media: FooterMedia;
  /** Texto del borrador fuera del campo: sobrevive al remonte del footer. */
  draftRef: MutableRefObject<string>;
  onSend: (text: string) => void;
  onPreviewClick: (src: string) => void;
  onEscuchandoChange?: (escuchando: boolean) => void;
}

interface EnvioCampoArgs {
  text: string;
  cambiarTexto: (valor: string) => void;
  media: FooterMedia;
  isSending: boolean;
  onSend: (text: string) => void;
  descartarError: () => void;
  pickFile: (file: File) => Promise<void>;
}

interface CampoPoloProps {
  text: string;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  isSending: boolean;
  disponible: boolean;
  onChange: (evento: ChangeEvent<HTMLTextAreaElement>) => void;
  onKeyDown: (evento: KeyboardEvent<HTMLTextAreaElement>) => void;
  onPaste: (evento: ClipboardEvent<HTMLTextAreaElement>) => void;
  onSend: () => void;
  onPickFile: (file: File) => Promise<void>;
  onMicro: () => void;
}

const TEXTO_ERROR: Record<DictadoError, Parameters<typeof t>[0]> = {
  permiso: 'micPermissionDenied',
  'sin-microfono': 'dictationNoMic',
  nada: 'dictationNothing',
  falla: 'dictationFailed',
};

/** Pega lo dictado a lo escrito con un espacio y recorta al límite del mensaje. */
function unirDictado(previo: string, dictado: string): string {
  const unido = previo ? `${previo.trimEnd()} ${dictado}` : dictado;
  return unido.slice(0, MAX_MESSAGE_LENGTH);
}

/** Mientras escucha, Escape cancela el dictado y no llega a ChatModal, que minimiza con Escape. */
function useEscapeCancela(escuchando: boolean, cancelar: () => void): void {
  useEffect(() => {
    if (!escuchando) return undefined;
    const alPresionar = (evento: globalThis.KeyboardEvent) => {
      if (evento.key !== 'Escape') return;
      evento.stopPropagation();
      cancelar();
    };
    document.addEventListener('keydown', alPresionar, true);
    return () => document.removeEventListener('keydown', alPresionar, true);
  }, [escuchando, cancelar]);
}

/** Al cerrarse la escucha, el foco vuelve al campo de texto. */
function useFocoAlCerrar(escuchando: boolean, campo: RefObject<HTMLTextAreaElement | null>): void {
  const estabaEscuchando = useRef(false);
  useEffect(() => {
    if (estabaEscuchando.current && !escuchando) campo.current?.focus();
    estabaEscuchando.current = escuchando;
  }, [escuchando, campo]);
}

/** Avisa al padre del estado de escucha; al desmontarse el pie, avisa que ya no escucha. */
function useAvisoEscucha(escuchando: boolean, onEscuchandoChange?: (escuchando: boolean) => void): void {
  useEffect(() => {
    onEscuchandoChange?.(escuchando);
    return () => onEscuchandoChange?.(false);
  }, [escuchando, onEscuchandoChange]);
}

/** Envío, teclas, cambios y pegado del campo de polo. */
function useEnvioCampo({ text, cambiarTexto, media, isSending, onSend, descartarError, pickFile }: EnvioCampoArgs) {
  const handleSend = () => {
    if (isSending) return;
    descartarError();
    quitarAviso();
    // El texto acompaña al archivo: se conserva hasta que el archivo sale.
    if (media.selected) {
      onSend(text);
      return;
    }
    cambiarTexto('');
    onSend(text);
  };

  const handleKeyDown = (evento: KeyboardEvent<HTMLTextAreaElement>) => {
    if (evento.key === 'Enter' && !evento.shiftKey) {
      evento.preventDefault();
      if (!isSending) handleSend();
    }
  };

  const handleChange = (evento: ChangeEvent<HTMLTextAreaElement>) => {
    cambiarTexto(evento.target.value);
    descartarError();
    quitarAviso();
  };

  const handlePaste = (evento: ClipboardEvent<HTMLTextAreaElement>) => {
    const imagen = imagenPegada(evento.clipboardData?.items);
    if (!imagen) return;
    evento.preventDefault();
    pickFile(imagen).catch(avisarFallo('[PoloComposer] no se pudo pegar el archivo'));
  };

  return { handleSend, handleKeyDown, handleChange, handlePaste };
}

function CampoPolo({
  text,
  textareaRef,
  isSending,
  disponible,
  onChange,
  onKeyDown,
  onPaste,
  onSend,
  onPickFile,
  onMicro,
}: CampoPoloProps) {
  return (
    <div className="polo-campo">
      <AttachMenu disabled={isSending} onFile={onPickFile} />
      <textarea
        ref={textareaRef}
        rows={1}
        value={text}
        onChange={onChange}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        disabled={isSending}
        placeholder={t('messagePlaceholder')}
        aria-label={t('messageAriaLabel')}
        maxLength={MAX_MESSAGE_LENGTH}
        className="polo-campo-texto"
      />
      {disponible && <MicButton disabled={isSending} onClick={onMicro} />}
      <SendButton isSending={isSending} onClick={onSend} />
    </div>
  );
}

/** Estado del campo de polo: texto, dictado, archivo y envío, con sus efectos de escucha y de foco. */
function useCampoPolo({ isSending, media, draftRef, onSend, onEscuchandoChange }: PoloComposerProps) {
  // Al remontar (minimizar, volver del historial o cambiar de conversación), el texto vuelve desde el borrador.
  const [text, setText] = useState(() => draftRef.current);
  const textareaRef = useAutoGrowTextarea(text);
  const picker = useMediaPicker({ selected: media.selected, onSelected: media.onSelected, isSending });
  // Elegir otro archivo (botón o pegado) quita el aviso anterior antes de validar el nuevo.
  const elegirArchivo = (file: File) => {
    quitarAviso();
    return picker.pickFile(file);
  };
  const cambiarTexto = (valor: string) => {
    setText(valor);
    draftRef.current = valor;
  };
  const dictado = useDictado({ onTerminado: (trozo) => cambiarTexto(unirDictado(draftRef.current, trozo)) });
  useEscapeCancela(dictado.escuchando, dictado.cancelar);
  useFocoAlCerrar(dictado.escuchando, textareaRef);
  useAvisoEscucha(dictado.escuchando, onEscuchandoChange);
  useLimpiezaAlEnviar(media.selected !== null, isSending, () => cambiarTexto(''));
  const teclas = useEnvioCampo({
    text,
    cambiarTexto,
    media,
    isSending,
    onSend,
    descartarError: dictado.descartarError,
    pickFile: elegirArchivo,
  });
  return { text, textareaRef, dictado, elegirArchivo, teclas };
}

/** Pie del chat con el backend polo: archivo, campo, dictado y aviso de error. */
export function PoloComposer(props: PoloComposerProps) {
  const { isSending, media, onPreviewClick } = props;
  const { text, textareaRef, dictado, elegirArchivo, teclas } = useCampoPolo(props);
  const { aviso } = useSyncExternalStore(suscribirAlertas, obtenerEstadoAlertas);

  return (
    <>
      {media.selected && !isSending && <MediaChip media={media.selected} onRemove={media.onRemoved} onPreview={onPreviewClick} />}
      {dictado.error && <PoloNotice>{t(TEXTO_ERROR[dictado.error])}</PoloNotice>}
      {aviso && <PoloNotice>{aviso}</PoloNotice>}
      {dictado.escuchando ? (
        <DictationPanel
          confirmado={dictado.confirmado}
          provisional={dictado.provisional}
          onListo={dictado.terminar}
          onCancelar={dictado.cancelar}
        />
      ) : (
        <CampoPolo
          text={text}
          textareaRef={textareaRef}
          isSending={isSending}
          disponible={dictado.disponible}
          onChange={teclas.handleChange}
          onKeyDown={teclas.handleKeyDown}
          onPaste={teclas.handlePaste}
          onSend={teclas.handleSend}
          onPickFile={elegirArchivo}
          onMicro={dictado.iniciar}
        />
      )}
    </>
  );
}
