import request from 'supertest';

/**
 * Needs the Caddy gateway and the backend running (infrastructure/gateway).
 * Run with: GATEWAY_URL=http://localhost:3000 npm test
 */
const GATEWAY = process.env.GATEWAY_URL;
const describeIfGateway = GATEWAY ? describe : describe.skip;

describeIfGateway('Auth via Gateway', () => {
  it('routes login request to auth service', async () => {
    await request(GATEWAY!)
      .post('/auth/login')
      .send({ wallet: 'test-wallet', message: 'challenge', signature: 'invalid-sig' })
      .expect(401);
  });

  it('adds request id header', async () => {
    const res = await request(GATEWAY!)
      .post('/auth/login')
      .send({ wallet: 'test-wallet', message: 'challenge', signature: 'invalid-sig' });
    expect(res.headers).toHaveProperty('x-request-id');
  });
});
