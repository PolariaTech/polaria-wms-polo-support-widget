import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatFileSize, pickMediaFile, releaseSelectedMedia } from './selectedMedia';
import type { SelectedMedia } from '../types';

const MIB = 1024 * 1024;
const URL_VISTA = 'blob:http://localhost/vista';

/** Bytes sintéticos de 12: números tal cual y textos en ASCII; el resto se rellena con 0. */
function bytesOf(...partes: (number | string)[]): Uint8Array<ArrayBuffer> {
  const valores = partes.flatMap((parte) =>
    typeof parte === 'string' ? [...parte].map((letra) => letra.charCodeAt(0)) : [parte],
  );
  const bytes = new Uint8Array(12);
  valores.forEach((valor, indice) => {
    bytes[indice] = valor;
  });
  return bytes;
}

/** Elemento de medios falso: dispara loadedmetadata al asignar src, con la duración dada. */
class ElementoConDuracion extends EventTarget {
  preload = '';
  duration: number;

  constructor(duracion: number) {
    super();
    this.duration = duracion;
  }

  set src(_valor: string) {
    queueMicrotask(() => this.dispatchEvent(new Event('loadedmetadata')));
  }
}

function duracion(segundos: number): HTMLElement {
  return new ElementoConDuracion(segundos) as unknown as HTMLElement;
}

function conTamano(archivo: File, bytes: number): File {
  Object.defineProperty(archivo, 'size', { value: bytes });
  return archivo;
}

function medioDe(nombre: string): SelectedMedia {
  return {
    file: new File([bytesOf(0xff, 0xd8, 0xff)], nombre, { type: 'image/jpeg' }),
    tipo: 'image',
    contentType: 'image/jpeg',
    name: nombre,
    previewUrl: URL_VISTA,
  };
}

const JPEG = bytesOf(0xff, 0xd8, 0xff);
const MP4 = bytesOf(0, 0, 0, 0x18, 'ftyp', 'isom');

const revocar = vi.fn();

beforeEach(() => {
  revocar.mockClear();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue(URL_VISTA);
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(revocar);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('pickMediaFile: formato y tamaño', () => {
  it('[W-SEL-01] un JPEG válido devuelve el medio con nombre y vista previa', async () => {
    const foto = new File([JPEG], 'foto.jpg', { type: 'image/jpeg' });
    await expect(pickMediaFile(foto)).resolves.toEqual({
      ok: true,
      media: { file: foto, tipo: 'image', contentType: 'image/jpeg', name: 'foto.jpg', previewUrl: URL_VISTA },
    });
  });

  it('[W-SEL-02] un PDF renombrado a JPG se rechaza por contenido', async () => {
    const falso = new File([bytesOf('%PDF-1.7')], 'foto.jpg', { type: 'image/jpeg' });
    await expect(pickMediaFile(falso)).resolves.toEqual({
      ok: false,
      rejection: { reason: 'mismatch', fileName: 'foto.jpg', sizeBytes: falso.size, maxBytes: null },
    });
  });

  it('[W-SEL-03] un PDF declarado como PDF se rechaza por tipo', async () => {
    const pdf = new File([bytesOf('%PDF-1.7')], 'manual.pdf', { type: 'application/pdf' });
    await expect(pickMediaFile(pdf)).resolves.toEqual({
      ok: false,
      rejection: { reason: 'type', fileName: 'manual.pdf', sizeBytes: pdf.size, maxBytes: null },
    });
  });

  it('[W-SEL-04] una imagen de más de 5 MB se rechaza por tamaño con su máximo', async () => {
    const pesada = conTamano(new File([JPEG], 'foto.jpg', { type: 'image/jpeg' }), 5 * MIB + 1);
    await expect(pickMediaFile(pesada)).resolves.toEqual({
      ok: false,
      rejection: { reason: 'too-large', fileName: 'foto.jpg', sizeBytes: 5 * MIB + 1, maxBytes: 5 * MIB },
    });
  });
});

describe('pickMediaFile: video', () => {
  it('[W-SEL-05] un video de más de 3 minutos se rechaza por duración', async () => {
    vi.spyOn(document, 'createElement').mockReturnValueOnce(duracion(200));
    const clip = new File([MP4], 'clip.mp4', { type: 'video/mp4' });
    await expect(pickMediaFile(clip)).resolves.toEqual({
      ok: false,
      rejection: { reason: 'too-long', fileName: 'clip.mp4', sizeBytes: clip.size, maxBytes: null },
    });
  });

});

describe('releaseSelectedMedia y formatFileSize', () => {
  it('[W-SEL-09] revoca la vista previa solo si no se está enviando', () => {
    const medio = medioDe('foto.jpg');
    releaseSelectedMedia(medio, false);
    expect(revocar).toHaveBeenCalledWith(URL_VISTA);

    revocar.mockClear();
    releaseSelectedMedia(medio, true);
    expect(revocar).not.toHaveBeenCalled();

    releaseSelectedMedia(null, false);
    expect(revocar).not.toHaveBeenCalled();
  });

  it('[W-SEL-10] formatea el tamaño en KB o MB', () => {
    expect(formatFileSize(1)).toBe('1 KB');
    expect(formatFileSize(2048)).toBe('2 KB');
    expect(formatFileSize(5 * MIB)).toBe('5.0 MB');
    expect(formatFileSize(0)).toBe('1 KB');
    expect(formatFileSize(1536)).toBe('2 KB');
  });
});
