import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  METADATA_TIMEOUT_MS,
  checkMediaDuration,
  checkMediaSize,
  inspectMediaFile,
  readMediaDuration,
  sniffMedia,
} from './mediaValidation';
import { sniffImageMimeType } from './fileSignature';

const MIB = 1024 * 1024;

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

class FakeMediaElement extends EventTarget {
  duration: number;
  preload = '';
  private currentSrc = '';
  private readonly disparo: 'loadedmetadata' | 'error' | 'none';

  constructor(duration: number, disparo: 'loadedmetadata' | 'error' | 'none' = 'none') {
    super();
    this.duration = duration;
    this.disparo = disparo;
  }

  get src(): string {
    return this.currentSrc;
  }

  set src(valor: string) {
    this.currentSrc = valor;
    if (this.disparo !== 'none') {
      queueMicrotask(() => this.dispatchEvent(new Event(this.disparo)));
    }
  }
}

const revocar = vi.fn();

beforeEach(() => {
  revocar.mockClear();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:http://localhost/medio');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(revocar);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('sniffMedia', () => {
  it('[W-VAL-01] reconoce JPEG, PNG y WebP como imagen', () => {
    expect(sniffMedia(bytesOf(0xff, 0xd8, 0xff))).toEqual({ contentType: 'image/jpeg', tipo: 'image' });
    expect(sniffMedia(bytesOf(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toEqual({
      contentType: 'image/png',
      tipo: 'image',
    });
    expect(sniffMedia(bytesOf('RIFF', 0, 0, 0, 0, 'WEBP'))).toEqual({ contentType: 'image/webp', tipo: 'image' });
  });

  it('CONTROL: sniffImageMimeType ya reconoce JPEG, PNG y WebP', () => {
    expect(sniffImageMimeType(bytesOf(0xff, 0xd8, 0xff))).toBe('image/jpeg');
    expect(sniffImageMimeType(bytesOf('RIFF', 0, 0, 0, 0, 'WEBP'))).toBe('image/webp');
  });

  it('[W-VAL-02] reconoce un contenedor ftyp genérico como video/mp4', () => {
    expect(sniffMedia(bytesOf(0, 0, 0, 0x18, 'ftyp', 'isom'))).toEqual({ contentType: 'video/mp4', tipo: 'video' });
  });

  it('[W-VAL-03] reconoce QuickTime por la marca qt y por el átomo moov', () => {
    expect(sniffMedia(bytesOf(0, 0, 0, 0x18, 'ftyp', 'qt  '))).toEqual({
      contentType: 'video/quicktime',
      tipo: 'video',
    });
    expect(sniffMedia(bytesOf(0, 0, 0, 8, 'moov'))).toEqual({ contentType: 'video/quicktime', tipo: 'video' });
  });

  it('[W-RED-03] devuelve null para M4A, WebM, MP3, OGG y WAV: ya no son formatos permitidos', () => {
    expect(sniffMedia(bytesOf(0, 0, 0, 0x18, 'ftyp', 'M4A '))).toBeNull();
    expect(sniffMedia(bytesOf(0x1a, 0x45, 0xdf, 0xa3))).toBeNull();
    expect(sniffMedia(bytesOf('ID3'))).toBeNull();
    expect(sniffMedia(bytesOf(0xff, 0xfb))).toBeNull();
    expect(sniffMedia(bytesOf('OggS'))).toBeNull();
    expect(sniffMedia(bytesOf('RIFF', 0, 0, 0, 0, 'WAVE'))).toBeNull();
  });

  it('[W-RED-03] CONTROL: un ftyp isom sigue siendo video/mp4, y un M4A con más de 12 bytes sigue en null', () => {
    expect(sniffMedia(bytesOf(0, 0, 0, 0x18, 'ftyp', 'isom'))).toEqual({ contentType: 'video/mp4', tipo: 'video' });
    const m4aLargo = new Uint8Array(64);
    m4aLargo.set(bytesOf(0, 0, 0, 0x20, 'ftyp', 'M4A '));
    expect(sniffMedia(m4aLargo)).toBeNull();
  });

  it('[W-VAL-06] devuelve null para PDF y para RIFF que no es WAVE ni WEBP', () => {
    expect(sniffMedia(bytesOf('%PDF-1.7'))).toBeNull();
    expect(sniffMedia(bytesOf('RIFF', 0, 0, 0, 0, 'AVI '))).toBeNull();
  });

  it('[W-VAL-07] devuelve null con menos de 12 bytes aunque empiece con firma JPEG', () => {
    expect(sniffMedia(new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0]))).toBeNull();
  });
});

describe('checkMediaSize', () => {
  it('[W-VAL-08] aplica el límite por tipo y rechaza tamaños no válidos', () => {
    expect(checkMediaSize(5 * MIB, 'image')).toBeNull();
    expect(checkMediaSize(5 * MIB + 1, 'image')).toBe('too-large');
    expect(checkMediaSize(300 * MIB, 'video')).toBeNull();
    expect(checkMediaSize(300 * MIB + 1, 'video')).toBe('too-large');
    expect(checkMediaSize(0, 'image')).toBe('type');
    expect(checkMediaSize(1.5, 'image')).toBe('type');
  });
});

describe('checkMediaDuration', () => {
  it('[W-VAL-09] acepta hasta 185 segundos y rechaza más', () => {
    expect(checkMediaDuration(185)).toBeNull();
    expect(checkMediaDuration(185.01)).toBe('too-long');
  });

  it('CONTROL: si no se pudo leer la duración no bloquea', () => {
    expect(checkMediaDuration(null)).toBeNull();
  });
});

describe('readMediaDuration', () => {
  it('[W-VAL-10] resuelve la duración en loadedmetadata y revoca la URL', async () => {
    const elemento = new FakeMediaElement(12.5);
    const promesa = readMediaDuration(new Blob(['x']), () => elemento as unknown as HTMLMediaElement);
    elemento.dispatchEvent(new Event('loadedmetadata'));
    await expect(promesa).resolves.toBe(12.5);
    expect(revocar).toHaveBeenCalledWith('blob:http://localhost/medio');
  });

  it('[W-VAL-10] resuelve null en error, con duración NaN o Infinity', async () => {
    const conError = new FakeMediaElement(NaN);
    const promesaError = readMediaDuration(new Blob(['x']), () => conError as unknown as HTMLMediaElement);
    conError.dispatchEvent(new Event('error'));
    await expect(promesaError).resolves.toBeNull();

    const conNaN = new FakeMediaElement(NaN);
    const promesaNaN = readMediaDuration(new Blob(['x']), () => conNaN as unknown as HTMLMediaElement);
    conNaN.dispatchEvent(new Event('loadedmetadata'));
    await expect(promesaNaN).resolves.toBeNull();

    const conInfinito = new FakeMediaElement(Infinity);
    const promesaInf = readMediaDuration(new Blob(['x']), () => conInfinito as unknown as HTMLMediaElement);
    conInfinito.dispatchEvent(new Event('loadedmetadata'));
    await expect(promesaInf).resolves.toBeNull();
  });

  it('[W-VAL-10] sin eventos resuelve null al agotar el tiempo, revoca la URL y no deja temporizadores', async () => {
    vi.useFakeTimers();
    const elemento = new FakeMediaElement(10);
    const promesa = readMediaDuration(new Blob(['x']), () => elemento as unknown as HTMLMediaElement);
    await vi.advanceTimersByTimeAsync(METADATA_TIMEOUT_MS);
    await expect(promesa).resolves.toBeNull();
    expect(revocar).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('inspectMediaFile', () => {
  it('[W-VAL-11] rechaza un PDF por tipo', async () => {
    const pdf = new File([bytesOf('%PDF-1.7')], 'manual.pdf', { type: 'application/pdf' });
    await expect(inspectMediaFile(pdf)).resolves.toEqual({ ok: false, problem: 'type' });
  });

  it('[W-VAL-11] acepta una imagen JPEG sin leer duración', async () => {
    const creados = vi.spyOn(document, 'createElement');
    const jpeg = new File([bytesOf(0xff, 0xd8, 0xff)], 'foto.jpg', { type: 'image/jpeg' });
    await expect(inspectMediaFile(jpeg)).resolves.toEqual({
      ok: true,
      media: { contentType: 'image/jpeg', tipo: 'image' },
      durationSeconds: null,
    });
    expect(creados).not.toHaveBeenCalled();
  });

  it('[W-VAL-11] rechaza un MP4 de más de 185 s y acepta uno de 30 s con su duración', async () => {
    const mp4 = () => new File([bytesOf(0, 0, 0, 0x18, 'ftyp', 'isom')], 'clip.mp4', { type: 'video/mp4' });

    vi.spyOn(document, 'createElement')
      .mockReturnValueOnce(new FakeMediaElement(200, 'loadedmetadata') as unknown as HTMLElement)
      .mockReturnValueOnce(new FakeMediaElement(30, 'loadedmetadata') as unknown as HTMLElement);
    await expect(inspectMediaFile(mp4())).resolves.toEqual({ ok: false, problem: 'too-long' });
    await expect(inspectMediaFile(mp4())).resolves.toEqual({
      ok: true,
      media: { contentType: 'video/mp4', tipo: 'video' },
      durationSeconds: 30,
    });
  });

  it('[W-VAL-11] rechaza por tamaño un MP4 que pesa más de 300 MiB', async () => {
    const pesado = new File([bytesOf(0, 0, 0, 0x18, 'ftyp', 'isom')], 'grande.mp4', { type: 'video/mp4' });
    Object.defineProperty(pesado, 'size', { value: 300 * MIB + 1 });
    await expect(inspectMediaFile(pesado)).resolves.toEqual({ ok: false, problem: 'too-large' });
  });
});
