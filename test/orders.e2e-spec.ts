import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { actor, seedBotUser, startApp } from './support/app';

const DAY = '2023-04-10';
const auth = actor();

type IdRow = { id: number };
type OrderBody = IdRow & {
  number: string;
  status: string;
  channel: string;
  currency: string;
  rate: string | null;
  total: string;
  documentId: number | null;
  items: {
    variantId: number;
    qty: number;
    price: string;
    discount: string;
    total: string;
  }[];
};
type Placed = { order: OrderBody; replayed: boolean };
type AccountRow = IdRow & { name: string; balance: string };
type Stock = { variantId: number; qty: number };
type CashPage = {
  rows: { refType: string | null; refId: number | null; amount: string }[];
  total: number;
};

describe('Sales — orders (e2e)', () => {
  let app: INestApplication<App>;
  let http: App;

  let som: number;
  let karta: number;
  let dollar: number;
  let sotuv: number;
  let qaytarish: number;
  let bosh: number;
  let mijoz: number;
  let somPriced: number;
  let usdPriced: number;
  let unpriced: number;
  let productId: number;

  beforeAll(async () => {
    ({ app, http } = await startApp(auth));
    auth.sub = await seedBotUser(app, 'e2e-ord-bot', 'E2O');

    await clean();

    await post('/api/exchange-rates', { date: DAY, rate: 12000 });

    const sizeId = await post<IdRow>('/api/sizes', {
      name: 'E2OS',
      sortOrder: 9803,
    }).then((r) => r.id);
    const qora = await post<IdRow>('/api/colors', { name: 'E2O Qora' }).then(
      (r) => r.id,
    );
    const oq = await post<IdRow>('/api/colors', { name: 'E2O Oq' }).then(
      (r) => r.id,
    );
    const kok = await post<IdRow>('/api/colors', { name: 'E2O Kok' }).then(
      (r) => r.id,
    );

    productId = await post<IdRow>('/api/products', {
      name: 'E2O Koylak',
      code: 'E2O1',
    }).then((r) => r.id);

    const built = await post<{ variants: IdRow[] }>('/api/product-variants', {
      productId,
      sizeIds: [sizeId],
      colors: [{ colorId: qora }, { colorId: oq }, { colorId: kok }],
    });
    [somPriced, usdPriced, unpriced] = built.variants.map((v) => v.id);

    await post('/api/product-prices', {
      variantId: somPriced,
      date: DAY,
      currency: 'UZS',
      price: 100000,
      cost: 60000,
    });
    await post('/api/product-prices', {
      variantId: usdPriced,
      date: DAY,
      currency: 'USD',
      price: 10,
      cost: 6,
    });

    await post('/api/warehouse-movements/opening', {
      date: DAY,
      lines: [
        { variantId: somPriced, qty: 10 },
        { variantId: usdPriced, qty: 10 },
        { variantId: unpriced, qty: 10 },
      ],
    });

    som = await post<IdRow>('/api/cash-accounts', {
      name: 'E2O Kassa',
      currency: 'UZS',
    }).then((r) => r.id);
    karta = await post<IdRow>('/api/cash-accounts', {
      name: 'E2O Karta',
      currency: 'UZS',
    }).then((r) => r.id);
    dollar = await post<IdRow>('/api/cash-accounts', {
      name: 'E2O Dollar',
      currency: 'USD',
    }).then((r) => r.id);
    sotuv = await post<IdRow>('/api/cash-categories', {
      name: 'E2O Sotuv',
      direction: 'IN',
    }).then((r) => r.id);
    qaytarish = await post<IdRow>('/api/cash-categories', {
      name: 'E2O Qaytarish',
      direction: 'OUT',
    }).then((r) => r.id);
    bosh = await post<IdRow>('/api/cash-accounts', {
      name: 'E2O Bosh',
      currency: 'UZS',
    }).then((r) => r.id);
    mijoz = await post<IdRow>('/api/customers', { name: 'E2O Mijoz' }).then(
      (r) => r.id,
    );
  });

  afterAll(async () => {
    await clean();
    await app
      .get(DataSource)
      .query(`DELETE FROM users WHERE username = 'e2e-ord-bot'`);
    await app.close();
  });

  async function clean() {
    const db = app.get(DataSource);
    const ourVariants = `SELECT v.id FROM product_variants v
                           JOIN products p ON p.id = v.product_id
                          WHERE p.name LIKE 'E2O%'`;
    const ourAccounts = `SELECT id FROM cash_accounts WHERE name LIKE 'E2O%'`;
    const ourOrders = `SELECT id FROM orders WHERE number LIKE 'SALE-2023-%'`;

    const ourReturns = `SELECT id FROM order_returns WHERE order_id IN (${ourOrders})`;
    await db.query(
      `DELETE FROM order_return_items WHERE order_return_id IN (${ourReturns})`,
    );
    await db.query(`DELETE FROM order_returns WHERE id IN (${ourReturns})`);
    await db.query(`DELETE FROM order_items WHERE order_id IN (${ourOrders})`);
    await db.query(
      `DELETE FROM cash_transactions WHERE account_id IN (${ourAccounts})`,
    );
    await db.query(`DELETE FROM orders WHERE id IN (${ourOrders})`);
    await db.query(
      `DELETE FROM cash_account_balances WHERE account_id IN (${ourAccounts})`,
    );
    await db.query(`DELETE FROM cash_accounts WHERE name LIKE 'E2O%'`);
    await db.query(`DELETE FROM cash_categories WHERE name LIKE 'E2O%'`);
    await db.query(`DELETE FROM customers WHERE name LIKE 'E2O%'`);
    await db.query(
      `DELETE FROM warehouse_product_movements WHERE variant_id IN (${ourVariants})`,
    );
    await db.query(
      `DELETE FROM warehouse_product_balances WHERE variant_id IN (${ourVariants})`,
    );
    await db.query(
      `DELETE FROM warehouse_product_documents
        WHERE created_by IN (SELECT id FROM users WHERE username = 'e2e-ord-bot')`,
    );
    await db.query(
      `DELETE FROM product_prices WHERE variant_id IN (${ourVariants})`,
    );
    await db.query(
      `DELETE FROM product_barcodes WHERE variant_id IN (${ourVariants})`,
    );
    await db.query(`DELETE FROM product_variants WHERE id IN (${ourVariants})`);
    await db.query(`DELETE FROM products WHERE name LIKE 'E2O%'`);
    await db.query(`DELETE FROM sizes WHERE name LIKE 'E2OS%'`);
    await db.query(`DELETE FROM colors WHERE name LIKE 'E2O%'`);
    await db.query(
      `DELETE FROM exchange_rates WHERE date BETWEEN '2023-01-01' AND '2023-12-31'`,
    );
  }

  async function post<T>(path: string, body: unknown): Promise<T> {
    const res = await request(http)
      .post(path)
      .send(body as object);
    if (res.status !== 201) {
      throw new Error(`${path} -> ${res.status}: ${JSON.stringify(res.body)}`);
    }
    return res.body as T;
  }

  const sell = (body: Record<string, unknown>) =>
    request(http)
      .post('/api/orders')
      .send({
        date: DAY,
        categoryId: sotuv,
        lines: [{ variantId: somPriced, qty: 1 }],
        payments: [{ accountId: som, amount: 100000 }],
        ...body,
      });

  const stockOf = async (variantId: number): Promise<number> => {
    const res = await request(http)
      .get(`/api/warehouse-balances/${variantId}`)
      .expect(200);
    return (res.body as Stock).qty;
  };

  const balanceOf = async (id: number): Promise<string> => {
    const res = await request(http).get('/api/cash-accounts').expect(200);
    return (res.body as AccountRow[]).find((row) => row.id === id)!.balance;
  };

  describe('one sale, three writes', () => {
    it('takes the money, moves the stock and files the order', async () => {
      const res = await sell({
        customerId: mijoz,
        lines: [{ variantId: somPriced, qty: 2 }],
        payments: [{ accountId: som, amount: 200000 }],
      }).expect(201);
      const { order } = res.body as Placed;

      expect(order.number).toMatch(/^SALE-2023-\d{6}$/);
      expect(order.status).toBe('FULFILLED');
      expect(order.channel).toBe('SHOP');
      expect(order.total).toBe('200000.00');
      expect(order.items[0].price).toBe('100000.00');
      expect(order.documentId).not.toBeNull();

      expect(await stockOf(somPriced)).toBe(8);
      expect(await balanceOf(som)).toBe('200000.00');

      const cash = await request(http)
        .get(`/api/cash-transactions?accountId=${som}`)
        .expect(200);
      expect((cash.body as CashPage).rows[0]).toMatchObject({
        refType: 'ORDER',
        refId: order.id,
        amount: '200000.00',
      });
    });

    it('prices the line itself — the client cannot name a price', async () => {
      await sell({
        lines: [{ variantId: somPriced, qty: 1, price: 1 }],
      }).expect(400);
    });

    it('takes a discount off the line', async () => {
      const res = await sell({
        lines: [{ variantId: somPriced, qty: 1, discount: 15000 }],
        payments: [{ accountId: som, amount: 85000 }],
      }).expect(201);

      expect((res.body as Placed).order.total).toBe('85000.00');
    });

    it('refuses a discount larger than the line it discounts', async () => {
      await sell({
        lines: [{ variantId: somPriced, qty: 1, discount: 100001 }],
        payments: [{ accountId: som, amount: 1 }],
      }).expect(400);
    });
  });

  describe('a sale is paid in full', () => {
    it('refuses payments that do not add up', async () => {
      await sell({ payments: [{ accountId: som, amount: 90000 }] }).expect(400);
    });

    it('accepts one total split across two accounts', async () => {
      const before = await balanceOf(karta);

      await sell({
        payments: [
          { accountId: som, amount: 60000 },
          { accountId: karta, amount: 40000 },
        ],
      }).expect(201);

      expect(Number(await balanceOf(karta))).toBe(Number(before) + 40000);
    });

    it('refuses a tender split across two currencies', async () => {
      await sell({
        payments: [
          { accountId: som, amount: 50000 },
          { accountId: dollar, amount: 50000 },
        ],
      }).expect(400);
    });
  });

  describe('what a sale refuses', () => {
    it('leaves nothing behind when the shelf is too thin', async () => {
      const stock = await stockOf(somPriced);
      const money = await balanceOf(som);
      const orders = await request(http).get('/api/orders').expect(200);

      await sell({
        lines: [{ variantId: somPriced, qty: stock + 1 }],
        payments: [{ accountId: som, amount: 100000 * (stock + 1) }],
      }).expect(409);

      expect(await stockOf(somPriced)).toBe(stock);
      expect(await balanceOf(som)).toBe(money);
      const after = await request(http).get('/api/orders').expect(200);
      expect((after.body as { total: number }).total).toBe(
        (orders.body as { total: number }).total,
      );
    });

    it('refuses a garment nobody has priced', async () => {
      await sell({
        lines: [{ variantId: unpriced, qty: 1 }],
        payments: [{ accountId: som, amount: 100000 }],
      }).expect(409);
    });

    it('refuses a variant that is no longer sold', async () => {
      await request(http)
        .patch(`/api/product-variants/${unpriced}`)
        .send({ isActive: false })
        .expect(200);

      await sell({
        lines: [{ variantId: unpriced, qty: 1 }],
        payments: [{ accountId: som, amount: 100000 }],
      }).expect(400);
    });
  });

  describe('currency', () => {
    it('sells a dollar price for som at the rate of the day', async () => {
      const res = await sell({
        lines: [{ variantId: usdPriced, qty: 1 }],
        payments: [{ accountId: som, amount: 120000 }],
      }).expect(201);

      const { order } = res.body as Placed;
      expect(order.currency).toBe('UZS');
      expect(order.rate).toBe('12000.00');
      expect(order.items[0].price).toBe('120000.00');
    });

    it("keeps yesterday's revenue when the rate of that day is corrected", async () => {
      const sold = await sell({
        lines: [{ variantId: usdPriced, qty: 1 }],
        payments: [{ accountId: som, amount: 120000 }],
      }).expect(201);
      const { order } = sold.body as Placed;

      const effective = await request(http)
        .get(`/api/exchange-rates/effective?date=${DAY}`)
        .expect(200);
      const rateId = (effective.body as IdRow).id;

      await request(http)
        .patch(`/api/exchange-rates/${rateId}`)
        .send({ rate: 13000 })
        .expect(200);

      const after = await request(http)
        .get(`/api/orders/${order.id}`)
        .expect(200);
      const reread = after.body as OrderBody;
      expect(reread.rate).toBe('12000.00');
      expect(reread.items[0].price).toBe('120000.00');
      expect(reread.total).toBe('120000.00');

      await request(http)
        .patch(`/api/exchange-rates/${rateId}`)
        .send({ rate: 12000 })
        .expect(200);
    });
  });

  describe('the same sale sent twice', () => {
    it('replays the first one instead of selling the garment again', async () => {
      const first = await sell({ clientRef: 'e2o-once' }).expect(201);
      const stock = await stockOf(somPriced);

      const again = await sell({ clientRef: 'e2o-once' }).expect(201);

      expect((again.body as Placed).replayed).toBe(true);
      expect((again.body as Placed).order.id).toBe(
        (first.body as Placed).order.id,
      );
      expect(await stockOf(somPriced)).toBe(stock);
    });
  });

  describe('taking a sale back', () => {
    type ReturnBody = IdRow & {
      number: string;
      total: string;
      documentId: number | null;
      items: { orderItemId: number; qty: number; total: string }[];
    };
    type PlacedReturn = { orderReturn: ReturnBody; replayed: boolean };
    type Line = IdRow & { qty: number; total: string; returned: number };
    type Movement = IdRow & { documentId: number; document: { type: string } };

    beforeAll(async () => {
      await post('/api/warehouse-movements/opening', {
        date: DAY,
        lines: [{ variantId: somPriced, qty: 40 }],
      });
    });

    const sale = async (qty: number, discount = 0): Promise<OrderBody> => {
      const res = await sell({
        lines: [{ variantId: somPriced, qty, discount }],
        payments: [{ accountId: som, amount: 100000 * qty - discount }],
      }).expect(201);
      return (res.body as Placed).order;
    };

    const giveBack = (
      orderId: number,
      body: Record<string, unknown>,
    ): request.Test =>
      request(http)
        .post(`/api/orders/${orderId}/returns`)
        .send({ date: DAY, categoryId: qaytarish, ...body });

    const lineOf = async (orderId: number): Promise<Line> => {
      const res = await request(http).get(`/api/orders/${orderId}`).expect(200);
      return (res.body as { items: Line[] }).items[0];
    };

    it('gives back one of two pieces at what was paid for it', async () => {
      const order = await sale(2, 15000);
      const itemId = order.items[0] as unknown as IdRow;
      const stock = await stockOf(somPriced);
      const till = Number(await balanceOf(som));

      const res = await giveBack(order.id, {
        lines: [{ orderItemId: itemId.id, qty: 1 }],
        refunds: [{ accountId: som, amount: 92500 }],
      }).expect(201);

      const placed = (res.body as PlacedReturn).orderReturn;
      expect(placed.number).toMatch(/^RETURN-2023-\d{6}$/);
      expect(placed.total).toBe('92500.00');
      expect(placed.documentId).not.toBeNull();
      expect(await stockOf(somPriced)).toBe(stock + 1);
      expect(Number(await balanceOf(som))).toBe(till - 92500);
      expect((await lineOf(order.id)).returned).toBe(1);
    });

    it('closes a line with the remainder, so it refunds exactly what it took', async () => {
      const order = await sale(3, 10000);
      const itemId = (order.items[0] as unknown as IdRow).id;
      const refunds: string[] = [];

      for (const amount of [96666.67, 96666.67, 96666.66]) {
        const res = await giveBack(order.id, {
          lines: [{ orderItemId: itemId, qty: 1 }],
          refunds: [{ accountId: som, amount }],
        }).expect(201);
        refunds.push((res.body as PlacedReturn).orderReturn.total);
      }

      expect(refunds).toEqual(['96666.67', '96666.67', '96666.66']);
      expect(
        refunds.reduce((sum, value) => sum + Number(value), 0),
      ).toBeCloseTo(290000, 2);
      expect((await lineOf(order.id)).returned).toBe(3);
    });

    it('refuses to take back more than was sold, and leaves nothing behind', async () => {
      const order = await sale(1);
      const itemId = (order.items[0] as unknown as IdRow).id;
      await giveBack(order.id, {
        lines: [{ orderItemId: itemId, qty: 1 }],
        refunds: [{ accountId: som, amount: 100000 }],
      }).expect(201);
      const stock = await stockOf(somPriced);
      const till = await balanceOf(som);

      await giveBack(order.id, {
        lines: [{ orderItemId: itemId, qty: 1 }],
        refunds: [{ accountId: som, amount: 100000 }],
      }).expect(409);

      expect(await stockOf(somPriced)).toBe(stock);
      expect(await balanceOf(som)).toBe(till);
    });

    it('refuses refunds that do not add up to what the lines are worth', async () => {
      const order = await sale(1);
      await giveBack(order.id, {
        lines: [
          { orderItemId: (order.items[0] as unknown as IdRow).id, qty: 1 },
        ],
        refunds: [{ accountId: som, amount: 90000 }],
      }).expect(400);
    });

    it('refunds only in the currency the sale was paid in', async () => {
      const order = await sale(1);
      await giveBack(order.id, {
        lines: [
          { orderItemId: (order.items[0] as unknown as IdRow).id, qty: 1 },
        ],
        refunds: [{ accountId: dollar, amount: 100000 }],
      }).expect(400);
    });

    it('will not pay out money the till does not hold', async () => {
      const order = await sale(1);
      await giveBack(order.id, {
        lines: [
          { orderItemId: (order.items[0] as unknown as IdRow).id, qty: 1 },
        ],
        refunds: [{ accountId: bosh, amount: 100000 }],
      }).expect(409);
    });

    it('refuses a line that belongs to another sale', async () => {
      const first = await sale(1);
      const second = await sale(1);
      await giveBack(second.id, {
        lines: [
          { orderItemId: (first.items[0] as unknown as IdRow).id, qty: 1 },
        ],
        refunds: [{ accountId: som, amount: 100000 }],
      }).expect(400);
    });

    it('refuses a return dated before the sale', async () => {
      const order = await sale(1);
      await giveBack(order.id, {
        date: '2023-04-09',
        lines: [
          { orderItemId: (order.items[0] as unknown as IdRow).id, qty: 1 },
        ],
        refunds: [{ accountId: som, amount: 100000 }],
      }).expect(400);
    });

    it('replays the same return instead of refunding twice', async () => {
      const order = await sale(1);
      const body = {
        lines: [
          { orderItemId: (order.items[0] as unknown as IdRow).id, qty: 1 },
        ],
        refunds: [{ accountId: som, amount: 100000 }],
        clientRef: 'e2o-return-once',
      };
      const first = await giveBack(order.id, body).expect(201);
      const till = await balanceOf(som);

      const again = await giveBack(order.id, body).expect(201);

      expect((again.body as PlacedReturn).replayed).toBe(true);
      expect((again.body as PlacedReturn).orderReturn.id).toBe(
        (first.body as PlacedReturn).orderReturn.id,
      );
      expect(await balanceOf(som)).toBe(till);
    });

    it('lets exactly one of six clerks take back the last piece', async () => {
      const order = await sale(1);
      const itemId = (order.items[0] as unknown as IdRow).id;
      await request(http)
        .post('/api/cash-transactions')
        .send({
          accountId: som,
          categoryId: sotuv,
          date: DAY,
          direction: 'IN',
          amount: 10_000_000,
        })
        .expect(201);

      const all = await Promise.all(
        [1, 2, 3, 4, 5, 6].map(() =>
          giveBack(order.id, {
            lines: [{ orderItemId: itemId, qty: 1 }],
            refunds: [{ accountId: som, amount: 100000 }],
          }),
        ),
      );

      const losers = all.filter((res) => res.status !== 201);
      expect(all.length - losers.length).toBe(1);
      expect(losers.map((res) => res.status)).toEqual([
        409, 409, 409, 409, 409,
      ]);
      for (const res of losers) {
        expect((res.body as { message: string }).message).toContain(
          'cannot come back',
        );
      }
      expect((await lineOf(order.id)).returned).toBe(1);
    });

    it('stops the warehouse from undoing a sale behind its back', async () => {
      const order = await sale(1);

      await request(http)
        .post('/api/warehouse-movements/reversal')
        .send({ documentId: order.documentId, date: DAY })
        .expect(409);

      const history = await request(http)
        .get(`/api/warehouse-movements?variantId=${somPriced}`)
        .expect(200);
      const line = (history.body as { rows: Movement[] }).rows.find(
        (row) => row.documentId === order.documentId,
      )!;
      expect(line.document.type).toBe('SALE');

      await request(http)
        .post('/api/warehouse-movements/adjustment')
        .send({ movementId: line.id, date: DAY })
        .expect(409);
    });
  });
});
