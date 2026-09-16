import { catalogFields } from '@contract/catalog/dto/catalog-fields.schema';
import { describe, expect, it } from 'vitest';
import { hasCyrillic, suggestCode, transliterate } from './translit';

describe('transliterate', () => {
  it('turns a rejected name into one the API accepts', () => {
    const typed = 'Рубашка Оксфорд';
    expect(catalogFields.productName.safeParse(typed).success).toBe(false);
    const suggested = transliterate(typed);
    expect(suggested).toBe('Rubashka Oksford');
    expect(catalogFields.productName.safeParse(suggested).success).toBe(true);
  });

  it('keeps capitals capital, including where one letter becomes two', () => {
    expect(transliterate('Шим')).toBe('Shim');
    expect(transliterate('ЖАКЕТ')).toBe('ZHAKET');
  });

  it('carries the Uzbek letters the workshop actually types', () => {
    expect(transliterate('Кўйлак')).toBe("Ko'ylak");
    expect(transliterate('Ғоз')).toBe("G'oz");
  });

  it('leaves a Latin name alone', () => {
    expect(transliterate('Oxford Shirt')).toBe('Oxford Shirt');
    expect(hasCyrillic('Oxford Shirt')).toBe(false);
    expect(hasCyrillic('Рубашка')).toBe(true);
  });
});

describe('suggestCode', () => {
  it('reads from the first two words', () => {
    expect(suggestCode('Oxford Shirt')).toBe('OXFO-SH');
    expect(suggestCode('Koylak')).toBe('KOYLAK'.slice(0, 4));
  });

  it('works from a Cyrillic name, since the code is Latin too', () => {
    expect(suggestCode('Рубашка Оксфорд')).toBe('RUBA-OK');
  });

  it('has nothing to suggest for an empty name', () => {
    expect(suggestCode('   ')).toBe('');
  });
});
