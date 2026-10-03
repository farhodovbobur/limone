import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { actor, seedBotUser, startApp } from './support/app';
import { DataSource } from 'typeorm';

const DATE = '2022-03-10';
const LATER = '2022-03-11';

const auth = actor();
type IdRow = { id: number };
type Entry = IdRow & {
  number: string;
  direction: string;
  amount: string;
  currency: string;
  rate: string | null;
  transferId: string | null;
  reversesTransactionId: number | null;
};
type Posted = { transaction: Entry; replayed: boolean };
type Transfer = { from: Entry; to: Entry };
type AccountRow = IdRow & { name: string; balance: string };
type Page = { rows: Entry[]; total: number };
type ReportLine = {
  categoryId: number | null;
  categoryName: string | null;
  amount: string;
};
type ReportAccount = {
  accountId: number;
  name: string;
  currency: string;
  opening: string;
  in: ReportLine[];
  out: ReportLine[];
  totalIn: string;
  totalOut: string;
  closing: string;
};
type Report = { date: string; accounts: ReportAccount[] };

describe('Cash ledger (e2e)', () => {
  let app: INestApplication<App>;
  let http: App;
  let uzs: number;
  let usd: number;
  let income: number;
  let expense: number;

  beforeAll(async () => {
    ({ app, http } = await startApp(auth));

    auth.sub = await seedBotUser(app, 'e2e-cash-bot', 'E2C');

    await clean();

    uzs = await account('E2C Kassa', 'UZS');
    usd = await account('E2C Dollar', 'USD');
    income = await category('E2C Sotuv', 'IN');
    expense = await category('E2C Ijara', 'OUT');
  });

  afterAll(async () => {
    await clean();
    await app.close();
  });

  async function clean() {
    const db = app.get(DataSource);
    const ours = `SELECT id FROM cash_accounts WHERE name LIKE 'E2C%'`;
    await db.query(
      `DELETE FROM cash_transactions WHERE account_id IN (${ours})`,
    );
    await db.query(
      `DELETE FROM cash_account_balances WHERE account_id IN (${ours})`,
    );
    await db.query(`DELETE FROM cash_accounts WHERE name LIKE 'E2C%'`);
    await db.query(`DELETE FROM cash_categories WHERE name LIKE 'E2C%'`);
    await db.query(
      `DELETE FROM exchange_rates WHERE date BETWEEN '2022-01-01' AND '2022-12-31'`,
    );
  }

  const account = async (name: string, currency: string): Promise<number> => {
    const res = await request(http)
      .post('/api/cash-accounts')
      .send({ name, currency })
      .expect(201);
    return (res.body as IdRow).id;
  };

  const category = async (name: string, direction: string): Promise<number> => {
    const res = await request(http)
      .post('/api/cash-categories')
      .send({ name, direction })
      .expect(201);
    return (res.body as IdRow).id;
  };

  const balanceOf = async (id: number): Promise<string> => {
    const res = await request(http).get('/api/cash-accounts').expect(200);
    const row = (res.body as AccountRow[]).find((a) => a.id === id);
    return row!.balance;
  };

  const entry = (body: Record<string, unknown>) =>
    request(http)
      .post('/api/cash-transactions')
      .send({
        accountId: uzs,
        categoryId: income,
        date: DATE,
        direction: 'IN',
        ...body,
      });

  describe('writing money in and out', () => {
    it('raises the balance and numbers the entry by year', async () => {
      const res = await entry({ amount: 500000 }).expect(201);
      const posted = res.body as Posted;

      expect(posted.replayed).toBe(false);
      expect(posted.transaction.amount).toBe('500000.00');
      expect(posted.transaction.number).toMatch(/^CASH-2022-\d{6}$/);
      expect(await balanceOf(uzs)).toBe('500000.00');
    });

    it('lowers it again on the way out', async () => {
      await entry({
        categoryId: expense,
        direction: 'OUT',
        amount: 120000,
      }).expect(201);

      expect(await balanceOf(uzs)).toBe('380000.00');
    });

    it('refuses to pay out money the till does not hold', async () => {
      await entry({
        categoryId: expense,
        direction: 'OUT',
        amount: 380000.01,
      }).expect(409);

      expect(await balanceOf(uzs)).toBe('380000.00');
    });

    it('refuses a category that belongs to the other side', async () => {
      await entry({ categoryId: expense, amount: 1000 }).expect(400);
    });

    it('insists on a category, so every row says what it was for', async () => {
      await request(http)
        .post('/api/cash-transactions')
        .send({ accountId: uzs, date: DATE, direction: 'IN', amount: 1000 })
        .expect(400);
    });

    it('freezes the day rate on a foreign-currency account', async () => {
      await request(http)
        .post('/api/exchange-rates')
        .send({ date: DATE, rate: 12650 })
        .expect(201);

      const res = await entry({ accountId: usd, amount: 100 }).expect(201);

      expect((res.body as Posted).transaction.currency).toBe('USD');
      expect((res.body as Posted).transaction.rate).toBe('12650.00');
    });

    it('refuses to write into a closed account', async () => {
      const closing = await account('E2C Yopiq', 'UZS');
      await request(http)
        .patch(`/api/cash-accounts/${closing}`)
        .send({ isActive: false })
        .expect(200);

      await entry({ accountId: closing, amount: 1000 }).expect(409);
    });
  });

  describe('the same entry sent twice', () => {
    it('replays the first write instead of doubling the money', async () => {
      const first = await entry({ amount: 7000, clientRef: 'e2c-once' }).expect(
        201,
      );
      const again = await entry({ amount: 7000, clientRef: 'e2c-once' }).expect(
        201,
      );

      expect((again.body as Posted).replayed).toBe(true);
      expect((again.body as Posted).transaction.id).toBe(
        (first.body as Posted).transaction.id,
      );
      expect(await balanceOf(uzs)).toBe('387000.00');
    });

    it('refuses the reference when it names a different entry', async () => {
      await entry({ amount: 9999, clientRef: 'e2c-once' }).expect(409);
    });
  });

  describe('taking an entry back', () => {
    it('writes the opposite row and returns the balance', async () => {
      const before = await balanceOf(uzs);
      const written = await entry({ amount: 50000 }).expect(201);
      const id = (written.body as Posted).transaction.id;

      const res = await request(http)
        .post(`/api/cash-transactions/${id}/reverse`)
        .send({ date: LATER, note: 'Xato yozuv' })
        .expect(201);

      const back = (res.body as Posted).transaction;
      expect(back.direction).toBe('OUT');
      expect(back.amount).toBe('50000.00');
      expect(back.reversesTransactionId).toBe(id);
      expect(await balanceOf(uzs)).toBe(before);
    });

    it('refuses to take the same entry back twice', async () => {
      const written = await entry({ amount: 4000 }).expect(201);
      const id = (written.body as Posted).transaction.id;

      await request(http)
        .post(`/api/cash-transactions/${id}/reverse`)
        .send({ date: LATER })
        .expect(201);
      await request(http)
        .post(`/api/cash-transactions/${id}/reverse`)
        .send({ date: LATER })
        .expect(409);
    });

    it('refuses to reverse a reversal', async () => {
      const written = await entry({ amount: 3000 }).expect(201);
      const first = await request(http)
        .post(
          `/api/cash-transactions/${(written.body as Posted).transaction.id}/reverse`,
        )
        .send({ date: LATER })
        .expect(201);

      await request(http)
        .post(
          `/api/cash-transactions/${(first.body as Posted).transaction.id}/reverse`,
        )
        .send({ date: LATER })
        .expect(409);
    });
  });

  describe('moving money between accounts', () => {
    it('writes one pair under a single transfer id', async () => {
      const other = await account('E2C Karta', 'UZS');
      const before = await balanceOf(uzs);

      const res = await request(http)
        .post('/api/cash-transactions/transfer')
        .send({
          fromAccountId: uzs,
          toAccountId: other,
          date: DATE,
          amount: 100000,
        })
        .expect(201);

      const moved = res.body as Transfer;
      expect(moved.from.direction).toBe('OUT');
      expect(moved.to.direction).toBe('IN');
      expect(moved.from.transferId).toBe(moved.to.transferId);
      expect(await balanceOf(other)).toBe('100000.00');
      expect(Number(await balanceOf(uzs))).toBe(Number(before) - 100000);
    });

    it('refuses to move money between two currencies', async () => {
      await request(http)
        .post('/api/cash-transactions/transfer')
        .send({
          fromAccountId: uzs,
          toAccountId: usd,
          date: DATE,
          amount: 1000,
        })
        .expect(400);
    });

    it('refuses a transfer that goes nowhere', async () => {
      await request(http)
        .post('/api/cash-transactions/transfer')
        .send({ fromAccountId: uzs, toAccountId: uzs, date: DATE, amount: 10 })
        .expect(400);
    });
  });

  describe('two writers at once', () => {
    it('lets exactly one of them empty the till', async () => {
      const race = await account('E2C Poyga', 'UZS');
      await entry({ accountId: race, amount: 10000 }).expect(201);

      const all = await Promise.all(
        [1, 2, 3].map(() =>
          entry({
            accountId: race,
            categoryId: expense,
            direction: 'OUT',
            amount: 10000,
          }),
        ),
      );

      expect(all.map((res) => res.status).sort()).toEqual([201, 409, 409]);
      expect(await balanceOf(race)).toBe('0.00');
    });
  });

  describe('the ledger is the truth', () => {
    it('rebuilds every balance from the rows alone', async () => {
      const db = app.get(DataSource);
      const ours = `SELECT id FROM cash_accounts WHERE name LIKE 'E2C%'`;

      const before: { account_id: number; amount: string }[] = await db.query(
        `SELECT account_id, amount FROM cash_account_balances
          WHERE account_id IN (${ours}) ORDER BY account_id`,
      );

      await db.query(
        `DELETE FROM cash_account_balances WHERE account_id IN (${ours})`,
      );
      await db.query(
        `INSERT INTO cash_account_balances (account_id, amount, created_at, updated_at)
         SELECT account_id,
                SUM(CASE WHEN direction = 'IN' THEN amount ELSE -amount END),
                now(), now()
           FROM cash_transactions
          WHERE account_id IN (${ours})
          GROUP BY account_id`,
      );

      const after: { account_id: number; amount: string }[] = await db.query(
        `SELECT account_id, amount FROM cash_account_balances
          WHERE account_id IN (${ours}) ORDER BY account_id`,
      );

      expect(after).toEqual(before);
    });
  });

  describe('the daily report', () => {
    const report = async (date: string, accountId?: number) => {
      const query = accountId ? `&accountId=${accountId}` : '';
      const res = await request(http)
        .get(`/api/cash-report/daily?date=${date}${query}`)
        .expect(200);
      return res.body as Report;
    };

    it('opens where the day before closed and closes where the money stands', async () => {
      const day = await report(DATE, uzs);
      const row = day.accounts[0];

      expect(row.accountId).toBe(uzs);
      expect(
        Number(row.opening) + Number(row.totalIn) - Number(row.totalOut),
      ).toBeCloseTo(Number(row.closing), 2);
    });

    it('agrees with the account balance, counted the other way', async () => {
      const day = await report(LATER, uzs);

      expect(day.accounts[0].closing).toBe(await balanceOf(uzs));
    });

    it('names the category behind every sum, and leaves a transfer unnamed', async () => {
      const day = await report(DATE, uzs);
      const row = day.accounts[0];

      expect(row.in.every((line) => line.categoryName !== null)).toBe(true);
      expect(row.out.some((line) => line.categoryId === null)).toBe(true);
      expect(row.in.some((line) => line.categoryName === 'E2C Sotuv')).toBe(
        true,
      );
    });

    it('shows a quiet day as opening equals closing', async () => {
      const day = await report('2022-03-20', uzs);
      const row = day.accounts[0];

      expect(row.in).toEqual([]);
      expect(row.out).toEqual([]);
      expect(row.closing).toBe(row.opening);
    });

    it('covers every account when none is named', async () => {
      const day = await report(DATE);

      expect(day.accounts.length).toBeGreaterThan(1);
      expect(day.accounts.map((a) => a.accountId)).toContain(usd);
    });

    it('insists on the day it is reporting', async () => {
      await request(http).get('/api/cash-report/daily').expect(400);
      await request(http)
        .get(`/api/cash-report/daily?date=${DATE}&account=1`)
        .expect(400);
    });
  });

  describe('reading the ledger back', () => {
    it('filters by account, by side and by day', async () => {
      const mine = await request(http)
        .get(`/api/cash-transactions?accountId=${uzs}&direction=OUT`)
        .expect(200);

      const page = mine.body as Page;
      expect(page.total).toBeGreaterThan(0);
      expect(page.rows.every((row) => row.direction === 'OUT')).toBe(true);

      const laterOnly = await request(http)
        .get(`/api/cash-transactions?accountId=${uzs}&from=${LATER}`)
        .expect(200);
      expect((laterOnly.body as Page).rows.length).toBeGreaterThan(0);

      const none = await request(http)
        .get(`/api/cash-transactions?accountId=${uzs}&to=2022-01-01`)
        .expect(200);
      expect((none.body as Page).total).toBe(0);
    });

    it('refuses a filter nobody declared', async () => {
      await request(http)
        .get('/api/cash-transactions?accountName=Kassa')
        .expect(400);
    });
  });
});
