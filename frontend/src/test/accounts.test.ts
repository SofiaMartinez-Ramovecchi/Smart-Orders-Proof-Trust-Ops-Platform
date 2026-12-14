import { beforeEach, describe, expect, it } from 'vitest';
import { DemoGateway, DEMO_PERSONAS } from '@/api/demo.gateway';
import { DemoWallet } from '@/wallet/demo.wallet';
import { gains, usage, GAIN_DEFAULTS } from '@/lib/billing';
import type { Subscription } from '@/domain/types';

const PW = 'clave-segura-123';

async function loginAs(gw: DemoGateway, wallet: string) {
  const w = new DemoWallet(wallet);
  const { challenge } = await gw.requestChallenge(wallet);
  return gw.login({ publicKey: wallet, message: challenge, signature: await w.signMessage(challenge) });
}

const persona = (r: string) => DEMO_PERSONAS.find((p) => p.role === r)!;

describe('accounts: only the right people get in', () => {
  let gw: DemoGateway;
  beforeEach(() => {
    gw = new DemoGateway(null, 0);
  });

  it('registers a company on a 14-day trial and signs in with the password', async () => {
    const s = await gw.register({ name: 'Ana', company: 'Mi Pyme', email: 'Ana@Pyme.example', password: PW, plan: 'pyme' });
    expect(s.identity.roles).toContain('admin');
    expect(s.identity._links.billing).toBeDefined();
    const sub = await gw.subscription(s.token);
    expect(sub.status).toBe('trial');
    expect(sub.planId).toBe('pyme');
    const again = await gw.loginWithPassword({ email: 'ana@pyme.example', password: PW });
    expect(again.identity.email).toBe('ana@pyme.example');
  });

  it('rejects weak passwords and duplicate emails', async () => {
    await expect(gw.register({ name: 'A', company: 'B', email: 'a@b.example', password: 'corta1' })).rejects.toMatchObject({ code: 'PASSWORD_WEAK' });
    await gw.register({ name: 'A', company: 'B', email: 'a@b.example', password: PW });
    await expect(gw.register({ name: 'A', company: 'B', email: 'a@b.example', password: PW })).rejects.toMatchObject({ status: 409 });
  });

  it('gives the same error for unknown email and wrong password, and locks after 5 failures', async () => {
    await gw.register({ name: 'A', company: 'B', email: 'a@b.example', password: PW });
    const unknown = await gw.loginWithPassword({ email: 'x@b.example', password: PW }).catch((e) => e);
    const wrong = await gw.loginWithPassword({ email: 'a@b.example', password: 'otra-clave-999' }).catch((e) => e);
    expect(unknown.message).toBe(wrong.message);
    for (let i = 0; i < 4; i++) await gw.loginWithPassword({ email: 'a@b.example', password: 'otra-clave-999' }).catch(() => undefined);
    await expect(gw.loginWithPassword({ email: 'a@b.example', password: PW })).rejects.toMatchObject({ status: 423 });
  });

  it('invites a person with a single-use link and limits what they can do', async () => {
    const admin = await gw.register({ name: 'A', company: 'B', email: 'a@b.example', password: PW });
    const m = await gw.invite(admin.token, { name: 'Fede', email: 'fede@b.example', role: 'finance' });
    const token = new URLSearchParams(m.inviteUrl!.split('?')[1]).get('token')!;
    const fede = await gw.acceptInvite({ token, password: PW });
    expect(fede.identity.roles).toEqual(['finance']);
    expect(fede.identity._links.billing).toBeUndefined();
    expect(fede.identity._links.team).toBeUndefined();
    await expect(gw.members(fede.token)).rejects.toMatchObject({ status: 403 });
    await expect(gw.subscription(fede.token)).rejects.toMatchObject({ status: 403 });
    await expect(gw.acceptInvite({ token, password: PW })).rejects.toMatchObject({ code: 'INVITE_INVALID' });
  });

  it('changing permissions or removing access ends the session right away', async () => {
    const admin = await gw.register({ name: 'A', company: 'B', email: 'a@b.example', password: PW });
    const m = await gw.invite(admin.token, { name: 'Fede', email: 'fede@b.example', role: 'finance' });
    const token = new URLSearchParams(m.inviteUrl!.split('?')[1]).get('token')!;
    const fede = await gw.acceptInvite({ token, password: PW });
    await gw.updateMember(admin.token, m.id, { roles: ['logistics'] });
    await expect(gw.me(fede.token)).rejects.toMatchObject({ status: 401 });
    const fede2 = await gw.loginWithPassword({ email: 'fede@b.example', password: PW });
    expect(fede2.identity.roles).toEqual(['logistics']);
    await gw.removeMember(admin.token, m.id);
    await expect(gw.me(fede2.token)).rejects.toMatchObject({ status: 401 });
    await expect(gw.loginWithPassword({ email: 'fede@b.example', password: PW })).rejects.toMatchObject({ status: 401 });
  });

  it('keeps at least one administrator and never lets you remove yourself', async () => {
    const admin = await gw.register({ name: 'A', company: 'B', email: 'a@b.example', password: PW });
    await expect(gw.updateMember(admin.token, admin.identity.id, { roles: ['customer'] })).rejects.toBeTruthy();
    await expect(gw.removeMember(admin.token, admin.identity.id)).rejects.toBeTruthy();
  });

  it('changing the password invalidates the old session and returns a new one', async () => {
    const s = await gw.register({ name: 'A', company: 'B', email: 'a@b.example', password: PW });
    await expect(gw.changePassword(s.token, { current: 'mal-123456789', next: 'nueva-clave-456' })).rejects.toBeTruthy();
    const fresh = await gw.changePassword(s.token, { current: PW, next: 'nueva-clave-456' });
    await expect(gw.me(s.token)).rejects.toMatchObject({ status: 401 });
    expect((await gw.me(fresh.token)).email).toBe('a@b.example');
  });

  it('companies never see each other’s orders or team', async () => {
    const a = await gw.register({ name: 'A', company: 'A SA', email: 'a@a.example', password: PW });
    const b = await gw.register({ name: 'B', company: 'B SA', email: 'b@b.example', password: PW });
    const aIds = new Set((await gw.listOrders(a.token)).map((o) => o.id));
    const bOrders = await gw.listOrders(b.token);
    expect(bOrders.some((o) => aIds.has(o.id))).toBe(false);
    await expect(gw.getOrder(b.token, [...aIds][0])).rejects.toBeTruthy();
    expect((await gw.members(b.token)).map((m) => m.email)).toEqual(['b@b.example']);
  });
});

describe('billing and platform', () => {
  let gw: DemoGateway;
  beforeEach(() => {
    gw = new DemoGateway(null, 0);
  });

  it('pays through the (test) hosted checkout and activates the plan with an invoice', async () => {
    const s = await gw.register({ name: 'A', company: 'B', email: 'a@b.example', password: PW });
    const cs = await gw.startCheckout(s.token, {
      planId: 'profesional',
      cycle: 'annual',
      billing: { legalName: 'B SA', taxCondition: 'Responsable inscripto', email: 'a@b.example' },
    });
    expect(cs.amountUsd).toBe(400);
    expect(cs.redirectUrl).toContain(cs.id);
    await gw.completeTestPayment(s.token, cs.id, true);
    const sub = await gw.subscription(s.token);
    expect(sub.status).toBe('active');
    expect(sub.cycle).toBe('annual');
    const invoices = await gw.invoices(s.token);
    expect(invoices[0]).toMatchObject({ amountUsd: 400, status: 'paid' });
    await expect(gw.completeTestPayment(s.token, cs.id, true)).rejects.toMatchObject({ status: 409 });
  });

  it('the Empresa plan needs sales, and cancel keeps service until period end', async () => {
    const admin = await loginAs(gw, persona('admin').wallet);
    await expect(
      gw.startCheckout(admin.token, { planId: 'empresa', cycle: 'monthly', billing: { legalName: 'X', taxCondition: 'Exento', email: 'x@y.example' } }),
    ).rejects.toMatchObject({ code: 'SALES_REQUIRED' });
    const sub = await gw.cancelSubscription(admin.token);
    expect(sub.status).toBe('active');
    expect(sub.cancelAtPeriodEnd).toBe(true);
    expect((await gw.resumeSubscription(admin.token)).cancelAtPeriodEnd).toBe(false);
  });

  it('only the platform owner sees platform statistics', async () => {
    const owner = await loginAs(gw, persona('owner').wallet);
    expect(owner.identity._links.platform).toBeDefined();
    const stats = await gw.platformStats(owner.token);
    expect(stats.orgs.length).toBeGreaterThan(5);
    expect(stats.months).toHaveLength(12);
    const admin = await loginAs(gw, persona('admin').wallet);
    await expect(gw.platformStats(admin.token)).rejects.toMatchObject({ status: 403 });
  });

  it('usage projects the period and estimates gains from real volume', () => {
    const now = Date.parse('2026-12-16T00:00:00Z');
    const sub = {
      planId: 'mini',
      cycle: 'monthly',
      status: 'active',
      cancelAtPeriodEnd: false,
      currentPeriodStart: '2026-12-01T00:00:00Z',
      currentPeriodEnd: '2026-12-31T00:00:00Z',
      usage: { orders: 40, users: 2 },
      history: [
        { month: '2026-11', orders: 0, avgOrderAmount: 0, paidUsd: 3 },
        { month: '2026-12', orders: 60, avgOrderAmount: 87000, paidUsd: 3 },
      ],
    } as unknown as Subscription;
    const u = usage(sub, now);
    expect(u.pct).toBeCloseTo(40 / 50);
    expect(u.projected).toBe(80);
    expect(u.overageUsd).toBeCloseTo(30 * 0.04);
    expect(u.nextChargeUsd).toBeCloseTo(3 + 1.2);
    const g = gains(sub.history, GAIN_DEFAULTS);
    expect(g[0].savingsUsd).toBe(0);
    expect(g[1].savingsUsd).toBeGreaterThan(3);
  });
});

describe('plans: USD 1 to USD 40', () => {
  it('the Uno plan: one person does everything, pays yearly, and only payment and receipt are sealed', async () => {
    const gw = new DemoGateway(null, 0);
    const s = await gw.register({ name: 'Lu', company: 'Velas Lu', email: 'lu@velas.example', password: PW, plan: 'uno' });
    expect(s.identity.roles).toEqual(expect.arrayContaining(['admin', 'finance', 'logistics', 'customer']));
    const sub = await gw.subscription(s.token);
    expect(sub).toMatchObject({ planId: 'uno', cycle: 'annual' });

    // Customers are free; internal people are not included in Uno.
    await gw.invite(s.token, { name: 'Clienta', email: 'clienta@velas.example', role: 'customer' });
    await expect(gw.invite(s.token, { name: 'Ayuda', email: 'ayuda@velas.example', role: 'logistics' })).rejects.toMatchObject({
      code: 'PLAN_ROLE',
      message: expect.stringContaining('plan Mini'),
    });

    // Monthly card billing is not offered for USD 1.
    const billing = { legalName: 'Lu', taxCondition: 'Monotributo', email: 'lu@velas.example' };
    await expect(gw.startCheckout(s.token, { planId: 'uno', cycle: 'monthly', billing })).rejects.toMatchObject({ code: 'ANNUAL_ONLY' });
    expect((await gw.startCheckout(s.token, { planId: 'uno', cycle: 'annual', billing })).amountUsd).toBe(10);

    // Key-step sealing: creation is stored but not sealed; payment and receipt are.
    const dir = await gw.directory(s.token);
    const o = await gw.createOrder(s.token, { title: 'Velas', details: '', amount: 5000, finance: dir.finance[0].wallet, logistics: dir.logistics[0].wallet });
    expect(o.proofs).toEqual({});
    const paid = await gw.follow(s.token, o._links['mark-paid']);
    expect(Object.keys(paid.proofs)).toEqual(['Paid']);
    const shipped = await gw.follow(s.token, paid._links['mark-shipping']);
    expect(Object.keys(shipped.proofs)).toEqual(['Paid']);
  });

  it('the Mini plan allows one helper for deliveries, and no more', async () => {
    const gw = new DemoGateway(null, 0);
    const s = await gw.register({ name: 'Rosa', company: 'Almacén', email: 'rosa@almacen.example', password: PW, plan: 'mini' });
    await gw.invite(s.token, { name: 'Juan', email: 'juan@almacen.example', role: 'logistics' });
    await expect(gw.invite(s.token, { name: 'Otro', email: 'otro@almacen.example', role: 'logistics' })).rejects.toMatchObject({ code: 'PLAN_SEATS' });
    await expect(gw.invite(s.token, { name: 'Marta', email: 'marta@almacen.example', role: 'finance' })).rejects.toMatchObject({ code: 'PLAN_ROLE' });
  });

  it('the bigger plans seal every step', async () => {
    const gw = new DemoGateway(null, 0);
    const s = await gw.register({ name: 'Ana', company: 'Pyme', email: 'ana@p.example', password: PW, plan: 'emprendedor' });
    const fin = await gw.invite(s.token, { name: 'Fin', email: 'fin@p.example', role: 'finance' });
    expect(fin.roles).toEqual(['finance']);
    await expect(gw.invite(s.token, { name: 'Legal', email: 'legal@p.example', role: 'legal' })).rejects.toMatchObject({ code: 'PLAN_ROLE' });
    const orders = await gw.listOrders(s.token);
    expect(orders.some((o) => o.proofs.Created)).toBe(true);
  });
});

describe('legal review (read-only, tamper-proof history)', () => {
  it('sees every order of the company, never gets an action, and exports verifiable evidence', async () => {
    const { auditTrail, evidencePackage } = await import('@/lib/evidence');
    const gw = new DemoGateway(null, 0);
    const legal = await loginAs(gw, persona('legal').wallet);
    const manager = await loginAs(gw, persona('manager').wallet);
    expect(legal.identity._links.audit).toBeDefined();
    expect(legal.identity._links['create-order']).toBeUndefined();
    expect(legal.identity._links.billing).toBeUndefined();
    const seen = await gw.listOrders(legal.token);
    expect(seen.length).toBe((await gw.listOrders(manager.token)).length);
    expect(seen.every((o) => !Object.keys(o._links).some((k) => k !== 'self'))).toBe(true);

    const trail = auditTrail(seen);
    expect(trail.length).toBeGreaterThan(seen.length);
    expect(trail[0].at >= trail[trail.length - 1].at).toBe(true);

    const now = new Date('2026-12-14T12:00:00Z');
    const a = await evidencePackage(seen[0], 'Dra. Paula', 'demo', now);
    const b = await evidencePackage(seen[0], 'Dra. Paula', 'demo', now);
    expect(a.huellaDelPaquete).toMatch(/^[0-9a-f]{64}$/);
    expect(a.huellaDelPaquete).toBe(b.huellaDelPaquete);
    const tampered = await evidencePackage({ ...seen[0], amount: seen[0].amount + 1 }, 'Dra. Paula', 'demo', now);
    expect(tampered.huellaDelPaquete).not.toBe(a.huellaDelPaquete);
  });
});
