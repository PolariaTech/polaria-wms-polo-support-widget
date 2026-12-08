import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PoloWorking } from './PoloWorking';
import { setLocale, t } from '../i18n';

const RUTA_SVG = join(process.cwd(), 'src', 'assets', 'polo-working-planta.svg');
const HASH_SVG_MARCA = 'd46a05df9814bd6daab7484dc647e735987921a6d67adf7f449f48fc9335642a';

let raiz: Root | null = null;
let host: HTMLDivElement | null = null;

beforeEach(() => {
  setLocale('es');
  host = document.createElement('div');
  document.body.appendChild(host);
  raiz = createRoot(host);
});

afterEach(() => {
  act(() => {
    raiz?.unmount();
  });
  raiz = null;
  host?.remove();
  host = null;
});

function montar(showLabel?: boolean): void {
  act(() => {
    raiz?.render(<PoloWorking label={t('poloWorking')} width={96} showLabel={showLabel} />);
  });
}

describe('PoloWorking', () => {
  it('[W-UI-10] el SVG de la animación es el de la marca (sha256)', () => {
    const contenido = readFileSync(RUTA_SVG);
    expect(createHash('sha256').update(contenido).digest('hex')).toBe(HASH_SVG_MARCA);
  });

  it('[W-UI-11] imagen decorativa de 96x71 sin SVG incrustado; el texto va en un span sr-only, o visible con showLabel', () => {
    montar();
    const imagen = host?.querySelector('img');
    expect(imagen?.getAttribute('alt')).toBe('');
    expect(imagen?.getAttribute('aria-hidden')).toBe('true');
    expect(imagen?.getAttribute('src')).toMatch(/^data:image\/svg\+xml|polo-working-planta/);
    expect(imagen?.getAttribute('width')).toBe('96');
    expect(imagen?.getAttribute('height')).toBe('71');
    expect(host?.querySelector('svg')).toBeNull();
    const etiqueta = host?.querySelector('span');
    expect(etiqueta?.textContent).toBe('Polo is working...');
    expect(etiqueta?.className).toContain('sr-only');

    montar(true);
    expect(host?.querySelector('span')?.className).not.toContain('sr-only');
  });
});
