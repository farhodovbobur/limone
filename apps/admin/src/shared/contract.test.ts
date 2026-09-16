import { describe, expect, it } from 'vitest';
import { catalogFields } from '@contract/catalog/dto/catalog-fields.schema';
import { exchangeRateFields } from '@contract/exchange-rates/dto/exchange-rate-fields.schema';
import { productPriceFields } from '@contract/pricing/dto/product-price-fields.schema';
import { warehouseFields } from '@contract/warehouse/dto/warehouse-fields.schema';
import { displayName } from '@contract/shared/i18n/locales';

describe('@contract alias', () => {
  it('rejects Cyrillic in a name, because a SKU would strip it to nothing', () => {
    expect(catalogFields.productName.safeParse('Ko`ylak').success).toBe(true);
    expect(catalogFields.productName.safeParse('Платье').success).toBe(false);
  });

  it('carries the same length limits the API enforces', () => {
    expect(catalogFields.productName.safeParse('x'.repeat(150)).success).toBe(
      true,
    );
    expect(catalogFields.productName.safeParse('x'.repeat(151)).success).toBe(
      false,
    );
    expect(catalogFields.productCode.safeParse('x'.repeat(31)).success).toBe(
      false,
    );
  });

  it('knows a colour is #RRGGBB and nothing else', () => {
    expect(catalogFields.hex.safeParse('#A8B04A').success).toBe(true);
    expect(catalogFields.hex.safeParse('A8B04A').success).toBe(false);
    expect(catalogFields.hex.safeParse('#ABC').success).toBe(false);
  });

  it('shows a category in the language the screen is being read in', () => {
    const dress = {
      name: "Ko'ylak",
      translations: { uz: "Ko'ylak", ru: 'Платье', en: 'Dress' },
    };

    expect(displayName(dress, 'ru')).toBe('Платье');
    expect(displayName(dress, 'en')).toBe('Dress');
    expect(displayName(dress, 'uz')).toBe("Ko'ylak");
  });

  it('falls back to Uzbek, then to the key, rather than showing nothing', () => {
    const half = { name: 'Xudi', translations: { uz: 'Xudi', ru: 'Худи' } };
    expect(displayName(half, 'en')).toBe('Xudi');

    expect(displayName({ name: 'Jaket', translations: null }, 'ru')).toBe(
      'Jaket',
    );
  });

  it('reaches the other modules that publish their fields', () => {
    expect(exchangeRateFields.date.safeParse('2026-08-26').success).toBe(true);
    expect(exchangeRateFields.date.safeParse('26.08.2026').success).toBe(false);
    expect(warehouseFields.qty.safeParse(0).success).toBe(false);
    expect(warehouseFields.countedQty.safeParse(0).success).toBe(true);
  });

  it('refuses a free garment, because zero is not a price', () => {
    expect(productPriceFields.money.safeParse(113_750).success).toBe(true);
    expect(productPriceFields.money.safeParse(0).success).toBe(false);
    expect(productPriceFields.money.safeParse(-1).success).toBe(false);
    expect(productPriceFields.note.safeParse('x'.repeat(501)).success).toBe(
      false,
    );
  });
});
