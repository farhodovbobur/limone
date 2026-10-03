import { salesFields } from './dto/sales-fields.schema';

describe('customer phone — the identity a storefront account will claim', () => {
  it.each([
    ['+998 90 123-45-67', '+998901234567'],
    ['+998 (90) 123.45.67', '+998901234567'],
    ['+998901234567', '+998901234567'],
    ['+1 212 555 0100', '+12125550100'],
    ['+44 20 7946 0958', '+442079460958'],
  ])('stores «%s» as %s', (typed, stored) => {
    expect(salesFields.phone.parse(typed)).toBe(stored);
  });

  it.each([
    ['901234567', 'no country code'],
    ['998901234567', 'country code without the plus'],
    ['+0998901234567', 'a country code cannot start with 0'],
    ['+99890', 'too short to be a number'],
    ['+1234567890123456', 'longer than any international number'],
    ["qo'ng'iroq", 'not a number at all'],
  ])('refuses «%s» — %s', (typed) => {
    expect(salesFields.phone.safeParse(typed).success).toBe(false);
  });
});
