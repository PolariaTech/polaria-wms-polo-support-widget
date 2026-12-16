import { describe, expect, it } from 'vitest';
import { flattenInlineText, parseInline } from './parseInline';
import { parseRichContent } from './parseRichContent';

describe('parseInline: variantes de Markdown que Polo puede emitir', () => {
  it('__negrita__ es negrita y no deja guiones bajos', () => {
    expect(parseInline('__Importante__ ya')).toEqual([
      { type: 'bold', children: [{ type: 'text', text: 'Importante' }] },
      { type: 'text', text: ' ya' },
    ]);
  });

  it('~~tachado~~ es tachado y no deja tildes', () => {
    expect(parseInline('~~viejo~~')).toEqual([
      { type: 'strike', children: [{ type: 'text', text: 'viejo' }] },
    ]);
  });

  it('***negrita cursiva*** no deja asteriscos sueltos', () => {
    expect(flattenInlineText(parseInline('***ambas***'))).toBe('ambas');
  });

  it('no toca los guiones bajos de nombres como snake_case_name', () => {
    expect(flattenInlineText(parseInline('snake_case_name'))).toBe('snake_case_name');
  });

  it('flattenInlineText devuelve el texto sin marcas', () => {
    expect(flattenInlineText(parseInline('**Paso** con `SKU` y *más*'))).toBe('Paso con SKU y más');
  });
});

describe('parseRichContent: títulos', () => {
  it('un título #### se reconoce como título y no deja los numerales', () => {
    expect(parseRichContent('#### Detalle')).toEqual([
      { type: 'heading', level: 3, children: [{ type: 'text', text: 'Detalle' }] },
    ]);
  });
});
