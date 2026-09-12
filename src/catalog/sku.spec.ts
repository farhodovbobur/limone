import { buildSku, shortCode, slugify, uniqueSku } from './sku';

describe('slugify', () => {
  it.each([
    ['Qora', 'QORA'],
    ["To'q ko'k", 'TOQKOK'],
    ['Kök', 'KOK'],
    ['Ko’k', 'KOK'],
    ['3XL', '3XL'],
    ['Ko ylak-01', 'KOYLAK01'],
  ])('%s -> %s', (input, expected) => {
    expect(slugify(input, 20)).toBe(expected);
  });

  it('truncates to the limit it is given', () => {
    expect(slugify('Jigarrangroq', 10)).toBe('JIGARRANGR');
  });
});

describe('shortCode', () => {
  it('takes three characters from a one-word colour', () => {
    expect(shortCode('Binafsha', 10)).toBe('BIN');
    expect(shortCode('Qora', 10)).toBe('QOR');
    expect(shortCode('Oq', 10)).toBe('OQ');
  });

  // The reason it is per word: three characters of the whole name would make
  // these two the same code, and the SKU would stop naming the colour.
  it('keeps two colours that share a first word apart', () => {
    expect(shortCode("To'q ko'k", 10)).toBe('TOQKOK');
    expect(shortCode("To'q kulrang", 10)).toBe('TOQKUL');
  });

  it('treats a hyphen as a word break', () => {
    expect(shortCode('Havo-rang', 10)).toBe('HAVRAN');
  });

  it('still obeys the limit it is given', () => {
    expect(shortCode('Bir ikki uch tort besh', 6)).toBe('BIRIKK');
  });
});

describe('buildSku', () => {
  const base = {
    productCode: 'KOY01',
    productName: "Ko'ylak-01",
    sizeName: 'M',
    colorName: 'Qora',
  };

  it('joins product, size and colour', () => {
    expect(buildSku(base)).toBe('KOY01-M-QOR');
  });

  it('appends the second colour when there is one', () => {
    expect(buildSku({ ...base, color2Name: 'Oq' })).toBe('KOY01-M-QOR-OQ');
  });

  it('ignores an empty second colour', () => {
    expect(buildSku({ ...base, color2Name: null })).toBe('KOY01-M-QOR');
  });

  it('falls back to the product name when there is no code', () => {
    expect(buildSku({ ...base, productCode: null })).toBe('KOYLAK01-M-QOR');
  });

  it('is order-sensitive — (black, white) is not (white, black)', () => {
    const a = buildSku({ ...base, colorName: 'Qora', color2Name: 'Oq' });
    const b = buildSku({ ...base, colorName: 'Oq', color2Name: 'Qora' });

    expect(a).not.toBe(b);
  });

  it('stays inside the varchar(60) column at full length', () => {
    const long = buildSku({
      productCode: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
      productName: 'x',
      sizeName: 'ABCDEFGHIJ',
      colorName: 'ABCDEFGHIJKLMNO',
      color2Name: 'ABCDEFGHIJKLMNO',
    });

    expect(long.length).toBeLessThanOrEqual(60);
  });
});

describe('uniqueSku', () => {
  it('returns the base when nothing holds it', () => {
    expect(uniqueSku('KOY01-M-QOR', () => false)).toBe('KOY01-M-QOR');
  });

  it('suffixes past the taken ones', () => {
    const taken = new Set(['KOY01-M-QOR', 'KOY01-M-QOR-2']);

    expect(uniqueSku('KOY01-M-QOR', (c) => taken.has(c))).toBe('KOY01-M-QOR-3');
  });
});
