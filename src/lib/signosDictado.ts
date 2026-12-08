/**
 * signosDictado.ts — Pone el signo de apertura «¿» en las preguntas que el
 * reconocimiento de voz dicta sin él. Copia aprobada de la maqueta
 * prueba-dictado.html (specs/014-widget); el comportamiento no cambia.
 */

/** Palabras con las que empieza una pregunta en español, con o sin preposición delante. */
const INICIO_PREGUNTA =
  /^(?:(?:(?:por|para|a|de|en|con|desde|hasta)\s+)?(?:qué|cómo|cuándo|cuánt[oa]s?|cuál(?:es)?|dónde|adónde|quién(?:es)?)|me|puedo|puedes|puede|podemos|podrías?|(?:verdad|no)(?=\?))(?!\p{L})/iu;

/** Marca de pausa tras la que puede empezar la pregunta. */
const MARCA_PAUSA = /[,;:]\s+/g;

/** Separa oraciones (por fin de oración o salto de línea); los separadores se conservan. */
const SEPARADOR_ORACIONES = /((?<=[.?!…])\s+|\n+)/;

/** Pone «¿» en la última pausa de la frase que abre una pregunta, o al principio si la frase entera lo es. */
function ponerApertura(frase: string): string {
  if (!frase.endsWith('?') || frase.includes('¿')) return frase;
  let corte = 0;
  for (const marca of frase.matchAll(MARCA_PAUSA)) {
    const desde = (marca.index ?? 0) + marca[0].length;
    if (INICIO_PREGUNTA.test(frase.slice(desde))) corte = desde;
  }
  return frase.slice(0, corte) + '¿' + frase.slice(corte);
}

/** Abre las preguntas del texto dictado. Solo actúa en español; en otros idiomas devuelve el texto tal cual. */
export function abrirPreguntas(texto: string, idioma: string): string {
  if (!idioma.startsWith('es')) return texto;
  return texto
    .split(SEPARADOR_ORACIONES)
    .map((parte, indice) => (indice % 2 ? parte : ponerApertura(parte)))
    .join('');
}
