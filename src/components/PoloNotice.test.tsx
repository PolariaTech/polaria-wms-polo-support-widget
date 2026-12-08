import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const RUTA_ASSETS = join(process.cwd(), 'src', 'assets');
const HUELLA_DUDA = '05a61b1ddb68532bd9a72928fa36fd521f2f3a2966717aab20107ce0cd33845e';

describe('ilustración de duda del aviso de Polo', () => {
  it('[W-DIC-25] la copia de duda-al-texto.svg en src/assets tiene la huella sha256 del original de maquetas', () => {
    const huella = createHash('sha256').update(readFileSync(join(RUTA_ASSETS, 'duda-al-texto.svg'))).digest('hex');
    expect(HUELLA_DUDA.startsWith('05a61b1d')).toBe(true);
    expect(huella).toBe(HUELLA_DUDA);
  });
});
