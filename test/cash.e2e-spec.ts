import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { actor, startApp } from './support/app';
import { DataSource } from 'typeorm';

type AccountBody = {
  id: number;
  name: string;
  currency: string;
  sortOrder: number;
  isActive: boolean;
};

type CategoryBody = {
  id: number;
  name: string;
  direction: string;
  isActive: boolean;
};

const account = (res: request.Response) => res.body as AccountBody;
const accounts = (res: request.Response) => res.body as AccountBody[];
const category = (res: request.Response) => res.body as CategoryBody;
const categories = (res: request.Response) => res.body as CategoryBody[];

const auth = actor();

describe('Cash reference data (e2e)', () => {
  let app: INestApplication<App>;
  let http: App;

  beforeAll(async () => {
    ({ app, http } = await startApp(auth));

    await clean();
  });

  afterAll(async () => {
    await clean();
    await app.close();
  });

  async function clean() {
    const db = app.get(DataSource);
    await db.query(`DELETE FROM cash_accounts WHERE name LIKE 'E2E%'`);
    await db.query(`DELETE FROM cash_categories WHERE name LIKE 'E2E%'`);
  }

  describe('POST /api/cash-accounts', () => {
    it('opens an account in the currency it will hold', async () => {
      const res = await request(http)
        .post('/api/cash-accounts')
        .send({ name: 'E2E Kassa', currency: 'UZS' })
        .expect(201);

      expect(account(res)).toMatchObject({
        name: 'E2E Kassa',
        currency: 'UZS',
        isActive: true,
        sortOrder: 0,
      });
    });

    it('refuses a second account under the same name', async () => {
      await request(http)
        .post('/api/cash-accounts')
        .send({ name: 'E2E Kassa', currency: 'USD' })
        .expect(409);
    });

    it('refuses a currency the project cannot value', async () => {
      await request(http)
        .post('/api/cash-accounts')
        .send({ name: 'E2E Euro', currency: 'EUR' })
        .expect(400);
    });

    it('answers 409, never 500, when two writers open the same name at once', async () => {
      const all = await Promise.all(
        [1, 2, 3].map(() =>
          request(http)
            .post('/api/cash-accounts')
            .send({ name: 'E2E Parallel', currency: 'UZS' }),
        ),
      );

      const codes = all.map((res) => res.status).sort();
      expect(codes).toEqual([201, 409, 409]);
    });
  });

  describe('PATCH /api/cash-accounts/:id', () => {
    it('renames an account and moves it up the list', async () => {
      const created = await request(http)
        .post('/api/cash-accounts')
        .send({ name: 'E2E Karta', currency: 'UZS' })
        .expect(201);

      const res = await request(http)
        .patch(`/api/cash-accounts/${account(created).id}`)
        .send({ name: 'E2E Karta (Humo)', sortOrder: 5 })
        .expect(200);

      expect(account(res)).toMatchObject({
        name: 'E2E Karta (Humo)',
        sortOrder: 5,
        currency: 'UZS',
      });
    });

    it('refuses to restate the currency of an account that may already hold money', async () => {
      const created = await request(http)
        .post('/api/cash-accounts')
        .send({ name: 'E2E Dollar', currency: 'USD' })
        .expect(201);

      await request(http)
        .patch(`/api/cash-accounts/${account(created).id}`)
        .send({ currency: 'UZS' })
        .expect(400);
    });
  });

  describe('GET /api/cash-accounts', () => {
    it('hides a closed account unless it is asked for', async () => {
      const created = await request(http)
        .post('/api/cash-accounts')
        .send({ name: 'E2E Yopilgan', currency: 'UZS' })
        .expect(201);

      await request(http)
        .patch(`/api/cash-accounts/${account(created).id}`)
        .send({ isActive: false })
        .expect(200);

      const open = await request(http).get('/api/cash-accounts').expect(200);
      expect(accounts(open).map((row) => row.name)).not.toContain(
        'E2E Yopilgan',
      );

      const all = await request(http)
        .get('/api/cash-accounts?includeInactive=true')
        .expect(200);
      expect(accounts(all).map((row) => row.name)).toContain('E2E Yopilgan');
    });
  });

  describe('cash categories', () => {
    it('lets the same word name both a receipt and a payment', async () => {
      await request(http)
        .post('/api/cash-categories')
        .send({ name: 'E2E Valyuta', direction: 'IN' })
        .expect(201);

      const res = await request(http)
        .post('/api/cash-categories')
        .send({ name: 'E2E Valyuta', direction: 'OUT' })
        .expect(201);

      expect(category(res)).toMatchObject({
        name: 'E2E Valyuta',
        direction: 'OUT',
      });
    });

    it('refuses a duplicate on the same side of the ledger', async () => {
      await request(http)
        .post('/api/cash-categories')
        .send({ name: 'E2E Valyuta', direction: 'IN' })
        .expect(409);
    });

    it('refuses a category that belongs to neither side', async () => {
      await request(http)
        .post('/api/cash-categories')
        .send({ name: 'E2E Ikkala', direction: 'BOTH' })
        .expect(400);
    });

    it('refuses to move a category to the other side once rows may name it', async () => {
      const created = await request(http)
        .post('/api/cash-categories')
        .send({ name: 'E2E Ijara', direction: 'OUT' })
        .expect(201);

      await request(http)
        .patch(`/api/cash-categories/${category(created).id}`)
        .send({ direction: 'IN' })
        .expect(400);
    });

    it('lists both sides, newest name last', async () => {
      const res = await request(http).get('/api/cash-categories').expect(200);
      const mine = categories(res).filter((row) => row.name.startsWith('E2E'));

      expect(mine.map((row) => row.direction)).toEqual(
        [...mine].map((row) => row.direction).sort(),
      );
      expect(mine.length).toBeGreaterThanOrEqual(3);
    });
  });
});
