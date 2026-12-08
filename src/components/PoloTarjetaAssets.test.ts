import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const HUELLA_CARGADOR = '27a8246287bfa4cec07e232425a47facbffa882aa0db405f4a715e9ad2de33a7';
const HUELLA_PLANTA = '0c9161bbf84243ecb87498c35c125073e4631d574781ee05b88602e7691fd1a8';

/** Huella sha256 del archivo de assets, o null si no existe. */
function huellaDeAsset(nombre: string): string | null {
  const ruta = join(process.cwd(), 'src', 'assets', nombre);
  return existsSync(ruta) ? createHash('sha256').update(readFileSync(ruta)).digest('hex') : null;
}

describe('escenas de la tarjeta de Polo', () => {
  it('[W-RED-22] las escenas sin fondo son copias exactas de la maqueta (sha256 completo)', () => {
    expect(huellaDeAsset('cargador-sin-fondo.svg')).toBe(HUELLA_CARGADOR);
    expect(huellaDeAsset('planta-sin-fondo.svg')).toBe(HUELLA_PLANTA);
  });
});
