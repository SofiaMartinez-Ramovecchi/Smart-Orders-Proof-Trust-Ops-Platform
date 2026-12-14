import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createApp, register, auth, addMember } from './app.helper';

/** Plan rules from docs/business/plans-low-cost.md, enforced by the server. */
describe('Plans HTTP (USD 1 to USD 40)', () => {
  let app: INestApplication;
  let server: any;

  beforeAll(async () => {
    app = await createApp();
    server = app.getHttpServer();
  });
  afterAll(() => app.close());

  const invite = (token: string, role: string, email: string) =>
    request(server).post('/org/members').set(auth(token)).send({ name: 'Persona', email, role });

  it('Uno: the owner does everything, customers are free, staff needs a bigger plan', async () => {
    const { token, body } = await register(app, { plan: 'uno' });
    expect(body.identity.roles).toEqual(expect.arrayContaining(['admin', 'finance', 'logistics', 'customer']));
    await invite(token, 'customer', 'clienta-uno@empresa.test').expect(201);
    const res = await invite(token, 'logistics', 'ayuda-uno@empresa.test').expect(403);
    expect(res.body.error).toMatchObject({ code: 'PLAN_ROLE', message: expect.stringContaining('plan Mini') });
  });

  it('Uno: only payment and receipt are sealed', async () => {
    const { token, body } = await register(app, { plan: 'uno' });
    const me = body.identity.id as string;
    const created = await request(server)
      .post('/orders')
      .set(auth(token))
      .send({ title: 'Velas', amount: 5000, finance: me, logistics: me })
      .expect(201);
    expect(created.body.proofs).toEqual({});
    const paid = await request(server).post(`/orders/${created.body.id}/mark-paid`).set(auth(token)).expect(200);
    expect(Object.keys(paid.body.proofs)).toEqual(['Paid']);
    const shipping = await request(server).post(`/orders/${created.body.id}/mark-shipping`).set(auth(token)).expect(200);
    expect(Object.keys(shipping.body.proofs)).toEqual(['Paid']);
  });

  it('Mini: one delivery helper, and no more people', async () => {
    const { token } = await register(app, { plan: 'mini' });
    await addMember(app, token, 'logistics', 'Juan');
    const seats = await invite(token, 'logistics', 'otro-mini@empresa.test').expect(403);
    expect(seats.body.error.code).toBe('PLAN_SEATS');
    const role = await invite(token, 'finance', 'fin-mini@empresa.test').expect(403);
    expect(role.body.error.code).toBe('PLAN_ROLE');
  });

  it('Emprendedor: Finance and Logistics yes, Legal from Pyme', async () => {
    const { token } = await register(app, { plan: 'emprendedor' });
    await invite(token, 'finance', 'fin-emp@empresa.test').expect(201);
    const res = await invite(token, 'legal', 'legal-emp@empresa.test').expect(403);
    expect(res.body.error.message).toContain('plan Pyme');
  });
});
