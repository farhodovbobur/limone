import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { actor, startApp } from './support/app';
import { DataSource } from 'typeorm';

type CustomerBody = {
  id: number;
  name: string;
  phone: string | null;
  note: string | null;
  isActive: boolean;
};

const customer = (res: request.Response) => res.body as CustomerBody;
const customers = (res: request.Response) => res.body as CustomerBody[];

const auth = actor();

describe('Sales — customers (e2e)', () => {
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
    await app
      .get(DataSource)
      .query(`DELETE FROM customers WHERE name LIKE 'E2S%'`);
  }

  it('keeps a walk-in buyer with the phone that reaches them', async () => {
    const res = await request(http)
      .post('/api/customers')
      .send({ name: 'E2S Dilnoza', phone: '+998901234567' })
      .expect(201);

    expect(customer(res)).toMatchObject({
      name: 'E2S Dilnoza',
      phone: '+998901234567',
      isActive: true,
    });
  });

  it('takes a customer with no phone at all, because most sales have none', async () => {
    const res = await request(http)
      .post('/api/customers')
      .send({ name: 'E2S Nomsiz' })
      .expect(201);

    expect(customer(res).phone).toBeNull();
  });

  it('refuses something that is not a phone number', async () => {
    await request(http)
      .post('/api/customers')
      .send({ name: 'E2S Xato', phone: 'qo‘ng‘iroq' })
      .expect(400);
  });

  it('keeps two customers who happen to share a name', async () => {
    await request(http)
      .post('/api/customers')
      .send({ name: 'E2S Dilnoza' })
      .expect(201);
  });

  it('stores the phone in one shape, however it was typed', async () => {
    const res = await request(http)
      .post('/api/customers')
      .send({ name: 'E2S Bobur', phone: '+998 90 111-22-33' })
      .expect(201);

    expect(customer(res).phone).toBe('+998901112233');
  });

  it('refuses the same phone typed another way, because it is the same person', async () => {
    await request(http)
      .post('/api/customers')
      .send({ name: 'E2S Boshqa', phone: '+998 (90) 111 22 33' })
      .expect(409);
  });

  it('refuses a number without its country code', async () => {
    await request(http)
      .post('/api/customers')
      .send({ name: 'E2S Mahalliy', phone: '901112233' })
      .expect(400);
  });

  it('lets any number of customers have no phone at all', async () => {
    await request(http)
      .post('/api/customers')
      .send({ name: 'E2S Telefonsiz' })
      .expect(201);
    await request(http)
      .post('/api/customers')
      .send({ name: 'E2S Telefonsiz' })
      .expect(201);
  });

  it('refuses to move a phone onto another customer', async () => {
    const other = await request(http)
      .post('/api/customers')
      .send({ name: 'E2S Ikkinchi', phone: '+998935556677' })
      .expect(201);

    await request(http)
      .patch(`/api/customers/${customer(other).id}`)
      .send({ phone: '+998901112233' })
      .expect(409);
  });

  it('renames and retires one without losing it', async () => {
    const created = await request(http)
      .post('/api/customers')
      .send({ name: 'E2S Eski' })
      .expect(201);

    await request(http)
      .patch(`/api/customers/${customer(created).id}`)
      .send({ name: 'E2S Yangi', isActive: false })
      .expect(200);

    const open = await request(http).get('/api/customers').expect(200);
    expect(customers(open).map((row) => row.name)).not.toContain('E2S Yangi');

    const all = await request(http)
      .get('/api/customers?includeInactive=true')
      .expect(200);
    expect(customers(all).map((row) => row.name)).toContain('E2S Yangi');
  });

  it('rejects a field nobody declared', async () => {
    await request(http)
      .post('/api/customers')
      .send({ name: 'E2S Qoshimcha', discount: 10 })
      .expect(400);
  });
});
