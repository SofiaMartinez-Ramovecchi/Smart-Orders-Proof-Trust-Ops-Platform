import { beforeEach, describe, expect, it } from 'vitest';
import { DemoGateway, DEMO_PERSONAS, seedOrders } from '@/api/demo.gateway';
import { DemoWallet } from '@/wallet/demo.wallet';

const [customer, finance, logistics, manager] = DEMO_PERSONAS;

async function loginAs(gw: DemoGateway, wallet: string) {
  const w = new DemoWallet(wallet);
  const { publicKey } = await w.connect();
  const { challenge } = await gw.requestChallenge(publicKey);
  return gw.login({ publicKey, message: challenge, signature: await w.signMessage(challenge) });
}

describe('DemoGateway (stand-in for Gateway + on-chain rules)', () => {
  let gw: DemoGateway;
  beforeEach(() => {
    gw = new DemoGateway(null, 0);
  });

  it('runs challenge → sign → verify and rejects a reused challenge', async () => {
    const w = new DemoWallet(customer.wallet);
    const { challenge } = await gw.requestChallenge(customer.wallet);
    const sig = await w.signMessage(challenge);
    const s = await gw.login({ publicKey: customer.wallet, message: challenge, signature: sig });
    expect(s.identity.roles).toEqual(['customer']);
    await expect(gw.login({ publicKey: customer.wallet, message: challenge, signature: sig })).rejects.toMatchObject({ status: 401 });
  });

  it('drives navigation through identity links', async () => {
    expect((await loginAs(gw, customer.wallet)).identity._links['create-order']).toBeDefined();
    expect((await loginAs(gw, finance.wallet)).identity._links['create-order']).toBeUndefined();
    expect((await loginAs(gw, manager.wallet)).identity._links.analytics).toBeDefined();
  });

  it('walks the full workflow, offering each action only to the right role', async () => {
    const c = await loginAs(gw, customer.wallet);
    const f = await loginAs(gw, finance.wallet);
    const l = await loginAs(gw, logistics.wallet);
    const dir = await gw.directory(c.token);

    let o = await gw.createOrder(c.token, { title: 'Sillas', details: '', amount: 5000, finance: finance.wallet, logistics: dir.logistics[0].wallet });
    expect(o.status).toBe('Created');
    expect(o._links['mark-paid']).toBeUndefined(); // customer can't pay-confirm

    const asFinance = await gw.getOrder(f.token, o.id);
    expect(Object.keys(asFinance._links)).toEqual(['self', 'mark-paid']);
    o = await gw.follow(f.token, asFinance._links['mark-paid']);
    expect(o.status).toBe('Paid');

    o = await gw.follow(l.token, (await gw.getOrder(l.token, o.id))._links['mark-shipping']);
    o = await gw.follow(l.token, o._links['mark-delivered']);
    expect(o.status).toBe('Delivered');

    o = await gw.follow(c.token, (await gw.getOrder(c.token, o.id))._links['mark-received']);
    expect(o.status).toBe('Received');
    expect(Object.keys(o.proofs)).toEqual(['Created', 'Paid', 'Shipping', 'Delivered', 'Received']);
  });

  it('rejects invalid transitions like the on-chain program does', async () => {
    const c = await loginAs(gw, customer.wallet);
    const f = await loginAs(gw, finance.wallet);
    const o = await gw.createOrder(c.token, { title: 'X', details: '', amount: 1, finance: finance.wallet, logistics: logistics.wallet });
    await expect(gw.follow(f.token, { href: `/orders/${o.id}/mark-shipping`, method: 'POST' })).rejects.toMatchObject({ status: 409 });
    await expect(gw.follow(c.token, { href: `/orders/${o.id}/mark-paid`, method: 'POST' })).rejects.toMatchObject({ status: 409 });
  });

  it('customers only see their own orders; managers see everything (read-only)', async () => {
    const c = await loginAs(gw, customer.wallet);
    const m = await loginAs(gw, manager.wallet);
    const mine = await gw.listOrders(c.token);
    const all = await gw.listOrders(m.token);
    expect(mine.every((o) => o.parties.customer.wallet === customer.wallet)).toBe(true);
    expect(all.length).toBeGreaterThan(mine.length);
    expect(all.every((o) => Object.keys(o._links).every((r) => r === 'self'))).toBe(true);
  });

  it('seeds consistent sample data (timestamps match status)', () => {
    for (const o of seedOrders(Date.now(), 7, 80)) {
      if (o.status === 'Received') expect(o.timestamps.receivedAt).toBeDefined();
      if (o.status === 'Created') expect(o.timestamps.paidAt).toBeUndefined();
    }
  });
});
