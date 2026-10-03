import {
  createCashAccountSchema,
  updateCashAccountSchema,
} from './dto/cash-account.dto';
import {
  createCashCategorySchema,
  updateCashCategorySchema,
} from './dto/cash-category.dto';

const account = { name: 'Kassa', currency: 'UZS' };
const category = { name: 'Sotuv', direction: 'IN' };

describe('cash account rules', () => {
  it('needs a name and a currency the project can hold', () => {
    expect(createCashAccountSchema.safeParse(account).success).toBe(true);
    expect(
      createCashAccountSchema.safeParse({ ...account, currency: 'EUR' })
        .success,
    ).toBe(false);
    expect(createCashAccountSchema.safeParse({ name: 'Kassa' }).success).toBe(
      false,
    );
  });

  it('trims the name and refuses an empty one', () => {
    expect(
      createCashAccountSchema.parse({ ...account, name: '  Karta  ' }).name,
    ).toBe('Karta');
    expect(
      createCashAccountSchema.safeParse({ ...account, name: '   ' }).success,
    ).toBe(false);
  });

  it('refuses to change the currency of an account that already holds money', () => {
    expect(updateCashAccountSchema.safeParse({ name: 'Naqd' }).success).toBe(
      true,
    );
    expect(updateCashAccountSchema.safeParse({ currency: 'USD' }).success).toBe(
      false,
    );
  });
});

describe('cash category rules', () => {
  it('belongs to one side of the ledger', () => {
    expect(createCashCategorySchema.safeParse(category).success).toBe(true);
    expect(
      createCashCategorySchema.safeParse({ ...category, direction: 'BOTH' })
        .success,
    ).toBe(false);
    expect(createCashCategorySchema.safeParse({ name: 'Ijara' }).success).toBe(
      false,
    );
  });

  it('refuses to move a category to the other side once it is in use', () => {
    expect(updateCashCategorySchema.safeParse({ name: 'Ijara' }).success).toBe(
      true,
    );
    expect(
      updateCashCategorySchema.safeParse({ direction: 'OUT' }).success,
    ).toBe(false);
  });

  it('rejects a field nobody declared, so a typo is not silently stored', () => {
    expect(
      createCashCategorySchema.safeParse({ ...category, kind: 'IN' }).success,
    ).toBe(false);
  });
});
