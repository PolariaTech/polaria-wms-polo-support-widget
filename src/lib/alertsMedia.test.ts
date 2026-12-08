import { beforeEach, describe, expect, it, vi } from 'vitest';
import { showMediaRejection } from './alerts';
import type { MediaRejection } from './selectedMedia';
import { setLocale } from '../i18n';

const MIB = 1024 * 1024;

const { disparar } = vi.hoisted(() => ({ disparar: vi.fn(() => Promise.resolve()) }));
vi.mock('sweetalert2', () => ({ default: { fire: disparar } }));

beforeEach(() => {
  disparar.mockClear();
  setLocale('es');
});

describe('showMediaRejection', () => {
  it('[W-ALR-01] muestra el título y el texto exactos de cada motivo', async () => {
    const casos: [MediaRejection, string, string][] = [
      [
        { reason: 'type', fileName: 'clip.mp4', sizeBytes: 1, maxBytes: null },
        'Formato no permitido',
        'No puedo recibir «clip.mp4». Acepto imágenes y videos MP4 o MOV.',
      ],
      [
        { reason: 'mismatch', fileName: 'clip.mp4', sizeBytes: 1, maxBytes: null },
        'El archivo no se puede leer',
        '«clip.mp4» parece estar dañado o renombrado.',
      ],
      [
        { reason: 'too-large', fileName: 'clip.mp4', sizeBytes: 301 * MIB, maxBytes: 300 * MIB },
        'Archivo demasiado grande',
        '«clip.mp4» pesa 301.0 MB. El máximo para este tipo es 300 MB.',
      ],
      [
        { reason: 'too-long', fileName: 'clip.mp4', sizeBytes: 1, maxBytes: null },
        'Archivo demasiado largo',
        '«clip.mp4» supera el máximo de 3 minutos.',
      ],
    ];
    for (const [rechazo, titulo, texto] of casos) {
      await showMediaRejection(rechazo);
      expect(disparar).toHaveBeenLastCalledWith(
        expect.objectContaining({ icon: 'warning', title: titulo, text: texto }),
      );
    }
    expect(disparar).toHaveBeenCalledTimes(casos.length);
  });
});
