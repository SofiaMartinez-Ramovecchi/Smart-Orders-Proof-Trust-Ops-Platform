import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createApp, register, auth, addMember, PASSWORD } from './app.helper';

describe('Identity & team HTTP', () => {
  let app: INestApplication;
  let server: any;

  beforeAll(async () => {
    app = await createApp();
    server = app.getHttpServer();
  });
  afterAll(() => app.close());

  it('GET /identity/me returns identity and role-driven links', async () => {
    const { token } = await register(app);
    const res = await request(server).get('/identity/me').set(auth(token)).expect(200);
    expect(res.body.identity).toMatchObject({ type: 'account', name: 'Ana Pérez' });
    expect(Object.keys(res.body._links)).toEqual(
      expect.arrayContaining(['self', 'profile', 'logout', 'orders', 'create-order', 'analytics', 'billing', 'team']),
    );
  });

  it('PATCH /identity/me updates name and email', async () => {
    const { token } = await register(app);
    const res = await request(server)
      .patch('/identity/me')
      .set(auth(token))
      .send({ name: 'Ana María', email: 'Nueva.Ana@Empresa.test' })
      .expect(200);
    expect(res.body.identity).toMatchObject({ name: 'Ana María', email: 'nueva.ana@empresa.test' });
  });

  it('changing the password signs out other sessions but keeps the caller signed in', async () => {
    const { token, email } = await register(app);
    const other = await request(server).post('/auth/login/password').send({ email, password: PASSWORD }).expect(200);

    await request(server)
      .post('/identity/me/password')
      .set(auth(token))
      .send({ current: 'equivocada-123', next: 'nueva-clave-2027' })
      .expect(400);

    const changed = await request(server)
      .post('/identity/me/password')
      .set(auth(token))
      .send({ current: PASSWORD, next: 'nueva-clave-2027' })
      .expect(200);

    await request(server).get('/identity/me').set(auth(other.body.session.token)).expect(401);
    await request(server).get('/identity/me').set(auth(token)).expect(401);
    await request(server).get('/identity/me').set(auth(changed.body.session.token)).expect(200);
    await request(server).post('/auth/login/password').send({ email, password: 'nueva-clave-2027' }).expect(200);
  });

  it('admins invite people; the invitation is single-use', async () => {
    const { token } = await register(app);
    const invite = await request(server)
      .post('/org/members')
      .set(auth(token))
      .send({ name: 'Marta', email: 'marta@empresa.test', role: 'finance' })
      .expect(201);
    expect(invite.body).toMatchObject({ name: 'Marta', roles: ['finance'], status: 'invited' });
    const inviteToken = new URLSearchParams(invite.body.inviteUrl.split('?')[1]).get('token');

    expect(invite.body.inviteUrl).toMatch(/^#\/invitacion\?token=/);

    // the invite page can show who it is for, without using it (twice is fine)
    for (let i = 0; i < 2; i++) {
      const info = await request(server).get(`/auth/invite/${inviteToken}`).expect(200);
      expect(info.body).toEqual({ name: 'Marta', email: 'marta@empresa.test', organization: expect.stringMatching(/^Empresa/) });
    }
    await request(server).get('/auth/invite/no-existe').expect(404);

    // invited people cannot log in before accepting
    await request(server).post('/auth/login/password').send({ email: 'marta@empresa.test', password: PASSWORD }).expect(401);

    const ok = await request(server).post('/auth/invite/accept').send({ token: inviteToken, password: PASSWORD }).expect(200);
    expect(ok.body.identity.roles).toEqual(['finance']);
    await request(server).post('/auth/invite/accept').send({ token: inviteToken, password: PASSWORD }).expect(400);
    await request(server).get(`/auth/invite/${inviteToken}`).expect(404);

    const list = await request(server).get('/org/members').set(auth(token)).expect(200);
    expect(list.body.map((m: { status: string }) => m.status)).toEqual(['active', 'active']);
  });

  it('only admins manage the team, and only their own company', async () => {
    const a = await register(app);
    const b = await register(app);
    const finance = await addMember(app, a.token, 'finance');

    await request(server).get('/org/members').set(auth(finance.token)).expect(403);
    await request(server).patch(`/org/members/${finance.id}`).set(auth(b.token)).send({ roles: ['admin'] }).expect(404);
    await request(server).delete(`/org/members/${finance.id}`).set(auth(b.token)).expect(404);
  });

  it('role changes apply on the next request; disabling cuts access immediately', async () => {
    const admin = await register(app);
    const person = await addMember(app, admin.token, 'customer');

    await request(server)
      .patch(`/org/members/${person.id}`)
      .set(auth(admin.token))
      .send({ roles: ['customer', 'logistics'] })
      .expect(200);
    const me = await request(server).get('/identity/me').set(auth(person.token)).expect(200);
    expect(me.body.identity.roles).toEqual(['customer', 'logistics']);

    await request(server).patch(`/org/members/${person.id}`).set(auth(admin.token)).send({ roles: ['owner'] }).expect(400);

    await request(server).delete(`/org/members/${person.id}`).set(auth(admin.token)).expect(204);
    await request(server).get('/identity/me').set(auth(person.token)).expect(401);
    const login = await request(server).post('/auth/login/password').send({ email: person.email, password: PASSWORD }).expect(403);
    expect(login.body.error.code).toBe('FORBIDDEN');
  });

  it('guard rails: you cannot remove yourself or the last admin', async () => {
    const admin = await register(app);
    const me = await request(server).get('/identity/me').set(auth(admin.token));
    const selfId = me.body.identity.id;

    const self = await request(server).delete(`/org/members/${selfId}`).set(auth(admin.token)).expect(409);
    expect(self.body.error.code).toBe('CANNOT_REMOVE_SELF');
    const last = await request(server)
      .patch(`/org/members/${selfId}`)
      .set(auth(admin.token))
      .send({ roles: ['manager'] })
      .expect(409);
    expect(last.body.error.code).toBe('LAST_ADMIN');

    // with a second admin, stepping down is fine
    const second = await addMember(app, admin.token, 'admin');
    expect(second.id).toBeDefined();
    await request(server).patch(`/org/members/${selfId}`).set(auth(admin.token)).send({ roles: ['manager'] }).expect(200);
  });

  it('directory lists active finance and logistics people of the company', async () => {
    const admin = await register(app);
    await addMember(app, admin.token, 'finance', 'Marta');
    await addMember(app, admin.token, 'logistics', 'Carlos');
    const res = await request(server).get('/identity/directory').set(auth(admin.token)).expect(200);
    expect(res.body.finance.map((p: { name: string }) => p.name)).toEqual(['Marta']);
    expect(res.body.logistics.map((p: { name: string }) => p.name)).toEqual(['Carlos']);
  });
});
