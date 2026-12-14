import request from 'supertest';
import nacl from 'tweetnacl';
import { INestApplication } from '@nestjs/common';
import { base58 } from '@/common/base58';
import { createApp, register, auth, PASSWORD } from './app.helper';

describe('Auth HTTP', () => {
  let app: INestApplication;
  let server: any;

  beforeAll(async () => {
    app = await createApp();
    server = app.getHttpServer();
  });
  afterAll(() => app.close());

  describe('wallet login (challenge → sign → verify)', () => {
    const keys = nacl.sign.keyPair();
    const wallet = base58.encode(keys.publicKey);
    const sign = (m: string) => base58.encode(nacl.sign.detached(new TextEncoder().encode(m), keys.secretKey));

    it('issues a challenge with a HATEOAS sign link', async () => {
      const res = await request(server).get(`/auth/challenge?wallet=${wallet}`).expect(200);
      expect(res.body.challenge).toContain(wallet);
      expect(res.body._links.sign).toEqual({ href: '/auth/login', method: 'POST' });
    });

    it('logs in with a real signature and auto-provisions a wallet customer', async () => {
      const { body } = await request(server).get(`/auth/challenge?wallet=${wallet}`);
      const res = await request(server)
        .post('/auth/login')
        .send({ wallet, message: body.challenge, signature: sign(body.challenge) })
        .expect(200);
      expect(res.body.token).toEqual(res.body.session.token);
      expect(res.body.tokenType).toBe('Bearer');
      expect(res.body.identity).toMatchObject({ type: 'wallet', roles: ['customer'] });
      expect(res.body._links.orders).toBeDefined();
      expect(res.body._links['create-order']).toBeUndefined(); // no company yet
    });

    it('returns 401 for an invalid signature, with a link to a new challenge', async () => {
      const { body } = await request(server).get(`/auth/challenge?wallet=${wallet}`);
      const res = await request(server)
        .post('/auth/login')
        .send({ wallet, message: body.challenge, signature: sign('other') })
        .expect(401);
      expect(res.body.error.code).toBe('INVALID_SIGNATURE');
      expect(res.body._links.challenge).toEqual({ href: '/auth/challenge', method: 'GET' });
    });
  });

  describe('register & password login', () => {
    it('registers a company on a 14-day trial; the creator administers it', async () => {
      const { body } = await register(app, { plan: 'inicial' });
      expect(body.identity.roles).toEqual(['admin', 'manager', 'customer']);
      expect(body.identity.organization.name).toMatch(/^Empresa/);
      expect(body._links.billing).toBeDefined();
      expect(body._links.team).toBeDefined();
      expect(body._links.platform).toBeUndefined();
    });

    it('rejects weak passwords and duplicate emails (case-insensitive)', async () => {
      const weak = await request(server)
        .post('/auth/register')
        .send({ name: 'A', company: 'B', email: 'weak@empresa.test', password: 'corta' })
        .expect(400);
      expect(weak.body.error.code).toBe('WEAK_PASSWORD');

      const { email } = await register(app);
      const dup = await request(server)
        .post('/auth/register')
        .send({ name: 'A', company: 'B', email: email.toUpperCase(), password: PASSWORD })
        .expect(409);
      expect(dup.body.error.code).toBe('EMAIL_TAKEN');
    });

    it('logs in with email + password; wrong password and unknown email look the same', async () => {
      const { email } = await register(app);
      await request(server).post('/auth/login/password').send({ email, password: PASSWORD }).expect(200);
      const wrong = await request(server).post('/auth/login/password').send({ email, password: 'otra-clave-123' }).expect(401);
      const unknown = await request(server)
        .post('/auth/login/password')
        .send({ email: 'nadie@empresa.test', password: 'otra-clave-123' })
        .expect(401);
      expect(wrong.body).toEqual(unknown.body);
    });

    it('locks the account for 15 minutes after 5 failed attempts', async () => {
      const { email } = await register(app);
      for (let i = 0; i < 5; i++) {
        await request(server).post('/auth/login/password').send({ email, password: 'mala-clave-123' }).expect(401);
      }
      const locked = await request(server).post('/auth/login/password').send({ email, password: PASSWORD }).expect(423);
      expect(locked.body.error.code).toBe('ACCOUNT_LOCKED');

      const realNow = Date.now();
      jest.spyOn(Date, 'now').mockReturnValue(realNow + 15 * 60 * 1000 + 1);
      await request(server).post('/auth/login/password').send({ email, password: PASSWORD }).expect(200);
      jest.restoreAllMocks();
    });

    it('password reset request always answers 204 (no enumeration)', async () => {
      await request(server).post('/auth/password/forgot').send({ email: 'nadie@empresa.test' }).expect(204);
    });

    it('rejects requests without a valid token', async () => {
      const res = await request(server).get('/identity/me').expect(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
      await request(server).get('/identity/me').set(auth('a.b.c')).expect(401);
      await request(server).get('/orders').expect(401);
    });
  });
});
