import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import { createPool, migrate } from '@/database/database';
import type { OneTimeTokenStore, Organization, OrganizationRepository, User, UserRepository } from '@/accounts/domain';
import type { Order, OrdersRepository } from '@/orders/domain';
import {
  InMemoryOneTimeTokenStore,
  InMemoryOrganizationRepository,
  InMemoryUserRepository,
} from '@/accounts/infrastructure/in-memory.repositories';
import {
  PostgresOneTimeTokenStore,
  PostgresOrganizationRepository,
  PostgresUserRepository,
} from '@/accounts/infrastructure/postgres.repositories';
import { InMemoryOrdersRepository } from '@/orders/infrastructure/in-memory.orders.repository';
import { PostgresOrdersRepository } from '@/orders/infrastructure/postgres.orders.repository';
import { freshDatabaseUrl } from '../db.helper';

type Stores = { users: UserRepository; orgs: OrganizationRepository; tokens: OneTimeTokenStore; orders: OrdersRepository };

const org = (over: Partial<Organization> = {}): Organization => ({
  id: `org-${randomUUID()}`,
  name: 'Comercial del Sur',
  planId: 'mini',
  status: 'trial',
  trialEndsAt: '2027-01-01T00:00:00.000Z',
  createdAt: '2026-12-01T10:00:00.000Z',
  ...over,
});

const user = (orgId: string, over: Partial<User> = {}): User => ({
  id: randomUUID(),
  type: 'account',
  name: 'Marta',
  email: `marta-${randomUUID()}@empresa.test`,
  passwordHash: 'scrypt$abc',
  roles: ['finance'],
  orgId,
  status: 'active',
  sessionVersion: 0,
  failedLogins: 0,
  createdAt: '2026-12-01T10:00:00.000Z',
  ...over,
});

const order = (orgId: string, number: number): Order => ({
  id: randomUUID(),
  orgId,
  number,
  title: 'Tornillos',
  details: '500 unidades',
  amount: 1234.5,
  status: 'Created',
  parties: {
    customer: { wallet: 'c', name: 'Ferretería' },
    finance: { wallet: 'f', name: 'Marta' },
    logistics: { wallet: 'l', name: 'Carlos' },
  },
  timestamps: { createdAt: '2026-12-01T10:00:00.000Z' },
  proofs: { Created: 'sig-1' },
});

function contract(name: string, setup: () => Promise<Stores | undefined>, teardown: () => Promise<void>) {
  const run = describe;
  run(`${name} stores`, () => {
    let s: Stores;
    beforeAll(async () => {
      const made = await setup();
      if (made) s = made;
    });
    afterAll(teardown);

    it('saves and reads organizations and users, round-tripping every field', async () => {
      const o = await s.orgs.save(org());
      expect(await s.orgs.findById(o.id)).toEqual(o);
      const u = user(o.id, { lockedUntil: 1_800_000_000_000 });
      await s.users.save(u);
      expect(await s.users.findById(u.id)).toEqual(u);
      expect(await s.users.findByEmail(u.email!)).toEqual(u);
      expect(await s.users.findById('nope')).toBeUndefined();
    });

    it('updates a user in place and lists by company', async () => {
      const o = await s.orgs.save(org());
      const a = await s.users.save(user(o.id));
      await s.users.save(user(o.id, { name: 'Carlos', roles: ['logistics'] }));
      await s.users.save({ ...a, status: 'disabled', sessionVersion: 3, lockedUntil: undefined });
      const list = await s.users.listByOrg(o.id);
      expect(list).toHaveLength(2);
      expect(list.find((x) => x.id === a.id)).toMatchObject({ status: 'disabled', sessionVersion: 3 });
      expect(list.find((x) => x.id === a.id)?.lockedUntil).toBeUndefined();
    });

    it('finds wallet users (no company, no email)', async () => {
      const w = user('', { type: 'wallet', email: undefined, passwordHash: undefined, orgId: undefined, wallet: `W${randomUUID()}` });
      await s.users.save(w);
      expect(await s.users.findByWallet(w.wallet!)).toEqual(w);
    });

    it('one-time tokens are single use and expire', async () => {
      const o = await s.orgs.save(org());
      const u = await s.users.save(user(o.id));
      const t = await s.tokens.issue(u.id, 'invite', 60_000);
      expect(await s.tokens.consume(t, 'password-reset')).toBeUndefined();
      expect(await s.tokens.peek(t, 'invite')).toMatchObject({ userId: u.id });
      expect(await s.tokens.peek(t, 'invite')).toMatchObject({ userId: u.id }); // peeking does not use it
      expect(await s.tokens.consume(t, 'invite')).toMatchObject({ userId: u.id, purpose: 'invite' });
      expect(await s.tokens.consume(t, 'invite')).toBeUndefined();
      expect(await s.tokens.peek(t, 'invite')).toBeUndefined();
      const expired = await s.tokens.issue(u.id, 'invite', -1);
      expect(await s.tokens.consume(expired, 'invite')).toBeUndefined();
    });

    it('numbers orders per company starting at 1001 and keeps insertion order', async () => {
      const a = `org-${randomUUID()}`;
      const b = `org-${randomUUID()}`;
      expect(await s.orders.nextNumber(a)).toBe(1001);
      expect(await s.orders.nextNumber(a)).toBe(1002);
      expect(await s.orders.nextNumber(b)).toBe(1001);
      const first = await s.orders.save(order(a, 1001));
      const second = await s.orders.save(order(a, 1002));
      expect(await s.orders.findById(first.id)).toEqual(first);
      const updated = { ...first, status: 'Paid' as const, proofs: { ...first.proofs, Paid: 'sig-2' } };
      await s.orders.save(updated);
      const ids = (await s.orders.list()).filter((x) => x.orgId === a).map((x) => x.id);
      expect(ids).toEqual([first.id, second.id]);
      const read = await s.orders.findById(first.id);
      expect(read).toEqual(updated);
      expect(Object.keys(read!.proofs)).toEqual(['Created', 'Paid']); // workflow order, not alphabetical
    });
  });
}

contract(
  'In-memory',
  async () => ({
    users: new InMemoryUserRepository(),
    orgs: new InMemoryOrganizationRepository(),
    tokens: new InMemoryOneTimeTokenStore(),
    orders: new InMemoryOrdersRepository(),
  }),
  async () => {},
);

let pool: Pool | undefined;
(process.env.TEST_DATABASE_URL ? describe : describe.skip)('PostgreSQL', () => {
  contract(
    'PostgreSQL',
    async () => {
      pool = createPool((await freshDatabaseUrl())!);
      expect(await migrate(pool)).toEqual(['001_accounts_and_orders']);
      expect(await migrate(pool)).toEqual([]); // idempotent
      return {
        users: new PostgresUserRepository(pool),
        orgs: new PostgresOrganizationRepository(pool),
        tokens: new PostgresOneTimeTokenStore(pool),
        orders: new PostgresOrdersRepository(pool),
      };
    },
    async () => {
      await pool?.end();
    },
  );
});
