import { describe, expect, it } from 'vitest';

/** Todos los .tsx de src, como texto. Tailwind solo ve las clases que aparecen completas en el código fuente. */
const fuentes = import.meta.glob('./**/*.tsx', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/**
 * Una plantilla de clases en la que un carácter de clase queda pegado a `${`
 * (p. ej. `p-[16px]${...}`): Tailwind no genera esa clase. Se mira dentro de
 * una asignación o atributo cuyo nombre contenga «clase» o «className».
 */
const PLANTILLA_DE_CLASES = /(?:[Cc]lase|className)\w*\s*=\s*\{?\s*`([^`]*)`/g;
const CARACTER_PEGADO_A_EXPRESION = /[a-z0-9\]]\$\{/;

function hayClasePegada(fuente: string): boolean {
  for (const coincidencia of fuente.matchAll(PLANTILLA_DE_CLASES)) {
    if (CARACTER_PEGADO_A_EXPRESION.test(coincidencia[1] ?? '')) return true;
  }
  return false;
}

describe('clases de Tailwind en plantillas', () => {
  it('[W-RED-32] ningún .tsx de src pega una clase a `${` dentro de una plantilla de clases', () => {
    expect(Object.keys(fuentes).length).toBeGreaterThan(0);
    const conClasePegada = Object.entries(fuentes)
      .filter(([, fuente]) => hayClasePegada(fuente))
      .map(([ruta]) => ruta);
    expect(conClasePegada).toEqual([]);
  });

  it('CONTROL del detector: una plantilla con espacio antes de `${` no se marca', () => {
    expect(hayClasePegada('const claseX = `p-[16px] ${condicion ? "h-full" : ""}`;')).toBe(false);
  });

  it('CONTROL del detector: una plantilla con `]` pegado a `${` sí se marca', () => {
    expect(hayClasePegada('const claseX = `p-[16px]${condicion ? "h-full" : ""}`;')).toBe(true);
  });
});
