import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createApp, register, auth, addMember } from './app.helper';

describe('Orders HTTP (in-memory workflow)', () => {
  let app: INestApplication;
  let server: any;
  let admin: string; // admin + manager + customer
  let finance: { token: string; id: string };
  let logistics: { token: string; id: string };
  let otherCustomer: { token: string; id: string };

  beforeAll(async () => {
    app = await createApp();
    server = app.getHttpServer();
    admin = (await register(app)).token;
    finance = await addMember(app, admin, 'finance', 'Marta');
    logistics = await addMember(app, admin, 'logistics', 'Carlos');
    otherCustomer = await addMember(app, admin, 'customer', 'Otro cliente');
  });
  afterAll(() => app.close());

  const create = (token = admin, body: Record<string, unknown> = {}) =>
    request(server)
      .post('/orders')
      .set(auth(token))
      .send({ title: 'Sillas', details: '4 sillas', amount: 150000, finance: finance.id, logistics: logistics.id, ...body });

  it('creates an order with the contract shape and a proof for the first step', async () => {
    const res = await create().expect(201);
    expect(res.body).toMatchObject({
      number: expect.any(Number),
      title: 'Sillas',
      status: 'Created',
      parties: { finance: { wallet: finance.id, name: 'Marta' }, logistics: { wallet: logistics.id, name: 'Carlos' } },
      _links: { self: { href: `/orders/${res.body.id}`, method: 'GET' } },
    });
    expect(res.body.proofs.Created).toEqual(expect.any(String));
    expect(res.body.orgId).toBeUndefined();
  });

  it('validates input and parties', async () => {
    expect((await create(admin, { title: '' }).expect(400)).body.error.code).toBe('TITLE_INVALID');
    expect((await create(admin, { amount: 0 }).expect(400)).body.error.code).toBe('AMOUNT_INVALID');
    expect((await create(admin, { details: 'x'.repeat(281) }).expect(400)).body.error.code).toBe('DETAILS_TOO_LONG');
    expect((await create(admin, { finance: logistics.id }).expect(400)).body.error.code).toBe('PARTIES_INVALID');
    await create(finance.token).expect(403); // finance is not a customer
  });

  it('runs the full workflow through HATEOAS links, each step by its party', async () => {
    const created = (await create().expect(201)).body;
    expect(created._links['mark-paid']).toBeUndefined();

    const asFinance = (await request(server).get(`/orders/${created.id}`).set(auth(finance.token)).expect(200)).body;
    expect(Object.keys(asFinance._links)).toEqual(['self', 'mark-paid']);
    const paid = await request(server).post(asFinance._links['mark-paid'].href).set(auth(finance.token)).expect(200);
    expect(paid.body.status).toBe('Paid');
    expect(paid.body.proofs.Paid).toEqual(expect.any(String));

    await request(server).post(`/orders/${created.id}/mark-shipping`).set(auth(logistics.token)).expect(200);
    const delivered = await request(server).post(`/orders/${created.id}/mark-delivered`).set(auth(logistics.token)).expect(200);
    expect(delivered.body.timestamps.deliveredAt).toBeDefined();

    const asCustomer = (await request(server).get(`/orders/${created.id}`).set(auth(admin)).expect(200)).body;
    expect(asCustomer._links['mark-received']).toBeDefined();
    const received = await request(server).post(`/orders/${created.id}/mark-received`).set(auth(admin)).expect(200);
    expect(received.body.status).toBe('Received');
    expect(Object.keys(received.body.proofs)).toEqual(['Created', 'Paid', 'Shipping', 'Delivered', 'Received']);
  });

  it('409 for an invalid transition, 403 for the wrong party, 404 for unknown actions', async () => {
    const o = (await create().expect(201)).body;
    const skip = await request(server).post(`/orders/${o.id}/mark-shipping`).set(auth(logistics.token)).expect(409);
    expect(skip.body.error.code).toBe('INVALID_STATE');
    await request(server).post(`/orders/${o.id}/mark-paid`).set(auth(admin)).expect(403);
    await request(server).post(`/orders/${o.id}/hack`).set(auth(finance.token)).expect(404);
  });

  it('visibility: customers see their own, parties see theirs, managers see all, outsiders nothing', async () => {
    const mine = (await create().expect(201)).body;
    const ids = async (token: string) =>
      (await request(server).get('/orders').set(auth(token)).expect(200)).body.map((o: { id: string }) => o.id);

    expect(await ids(admin)).toContain(mine.id); // manager + owner of it
    expect(await ids(finance.token)).toContain(mine.id);
    expect(await ids(otherCustomer.token)).not.toContain(mine.id);
    await request(server).get(`/orders/${mine.id}`).set(auth(otherCustomer.token)).expect(404);

    const stranger = await register(app);
    expect(await ids(stranger.token)).toEqual([]);
    await request(server).get(`/orders/${mine.id}`).set(auth(stranger.token)).expect(404);
  });
});
