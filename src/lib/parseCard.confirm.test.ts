import { describe, expect, it } from 'vitest';
import { parseCard } from './parseCard';

const CONFIRM = { type: 'confirm', summary: 'Pallet dañado en recepción, bodega norte.' };
const REGISTERED = { type: 'registered', key: 'POL-520', title: 'Pallet dañado en recepción' };

describe('parseCard confirm', () => {
  it('accepts a valid confirm card', () => {
    expect(parseCard(CONFIRM)).toEqual(CONFIRM);
  });

  it('keeps the line breaks of a multi-line summary as they came', () => {
    const multilinea = { type: 'confirm', summary: 'Pallet dañado\nBodega norte, turno mañana\n\nUrgente' };
    expect(parseCard(multilinea)).toEqual(multilinea);
  });

  it('rejects a confirm card whose summary is empty', () => {
    expect(parseCard({ type: 'confirm', summary: '' })).toBeUndefined();
  });

  it('rejects a confirm card whose summary is only spaces', () => {
    expect(parseCard({ type: 'confirm', summary: '   \n  ' })).toBeUndefined();
  });

  it('rejects a confirm card whose summary is not a string', () => {
    expect(parseCard({ type: 'confirm', summary: 42 })).toBeUndefined();
  });

  it('ignores an extra field and does not keep it', () => {
    expect(parseCard({ ...CONFIRM, extra: 'dato ajeno' })).toEqual(CONFIRM);
  });
});

describe('parseCard registered', () => {
  it('accepts a valid registered card', () => {
    expect(parseCard(REGISTERED)).toEqual(REGISTERED);
  });

  it('rejects a registered card without title', () => {
    expect(parseCard({ type: 'registered', key: 'POL-520' })).toBeUndefined();
  });

  it('rejects a registered card without key', () => {
    expect(parseCard({ type: 'registered', title: 'Pallet dañado en recepción' })).toBeUndefined();
  });

  it('rejects a registered card whose title is only spaces', () => {
    expect(parseCard({ ...REGISTERED, title: '  ' })).toBeUndefined();
  });
});

describe('parseCard unknown type', () => {
  it('rejects a card whose type is not known', () => {
    expect(parseCard({ type: 'approved', summary: 'Pallet dañado en recepción' })).toBeUndefined();
  });
});

describe('parseCard confirm con título', () => {
  const TITULO = 'Pallet dañado en recepción';

  it('[N-CARD-24] keeps a valid title and drops an empty, blank or non-text title without rejecting the card', () => {
    expect(parseCard({ ...CONFIRM, title: TITULO })).toEqual({ ...CONFIRM, title: TITULO });
    for (const titulo of ['', '   ', 42]) {
      expect(parseCard({ ...CONFIRM, title: titulo })).toEqual(CONFIRM);
      expect(parseCard({ ...CONFIRM, title: titulo })).not.toHaveProperty('title');
    }
  });
});
