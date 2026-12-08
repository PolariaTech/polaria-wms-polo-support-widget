/**
 * useMediaPicker — elegir un archivo en el backend polo.
 *
 * Si ya hay un archivo, pide confirmación para reemplazarlo. Valida el archivo
 * y, si falla, avisa y conserva la selección anterior; si va bien, libera la
 * vista previa anterior y entrega el medio nuevo. Los refs dan el valor actual
 * aunque la validación sea asíncrona.
 */
import { useRef } from 'react';
import type { SelectedMedia } from '../types';
import { confirmDestructiveAction, showMediaRejection } from '../lib/alerts';
import { pickMediaFile, releaseSelectedMedia, type PickResult } from '../lib/selectedMedia';
import { t } from '../i18n';

interface UseMediaPickerArgs {
  selected: SelectedMedia | null;
  onSelected: (media: SelectedMedia) => void;
  isSending: boolean;
}

interface MediaPicker {
  pickFile: (file: File) => Promise<void>;
}

export function useMediaPicker({ selected, onSelected, isSending }: UseMediaPickerArgs): MediaPicker {
  const selectedRef = useRef(selected);
  const isSendingRef = useRef(isSending);
  selectedRef.current = selected;
  isSendingRef.current = isSending;

  const confirmarReemplazo = (): Promise<boolean> => {
    if (!selectedRef.current) return Promise.resolve(true);
    return confirmDestructiveAction(t('confirmReplaceFileTitle'), t('confirmReplaceFileText'), t('confirmReplaceImageConfirm'));
  };

  const aplicar = async (resultado: PickResult): Promise<void> => {
    if (!resultado.ok) {
      await showMediaRejection(resultado.rejection);
      return;
    }
    releaseSelectedMedia(selectedRef.current, isSendingRef.current);
    onSelected(resultado.media);
  };

  /** Si leer el archivo lanza, se avisa como archivo que no se puede leer; la selección anterior se conserva. */
  const aplicarLectura = async (leer: () => PickResult | Promise<PickResult>, file: File): Promise<void> => {
    let resultado: PickResult;
    try {
      resultado = await leer();
    } catch {
      await showMediaRejection({ reason: 'mismatch', fileName: file.name, sizeBytes: file.size, maxBytes: null });
      return;
    }
    await aplicar(resultado);
  };

  const pickFile = async (file: File): Promise<void> => {
    if (!(await confirmarReemplazo())) return;
    await aplicarLectura(() => pickMediaFile(file), file);
  };

  return { pickFile };
}
