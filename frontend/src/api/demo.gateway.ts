import type {
  BillingDetails,
  Challenge,
  CheckoutRequest,
  CheckoutSession,
  Directory,
  Identity,
  Invoice,
  Link,
  Links,
  Member,
  NewOrderInput,
  Order,
  OrderStatus,
  Party,
  PlatformOrg,
  PlatformStats,
  RegisterInput,
  Role,
  Session,
  Subscription,
  SubscriptionStatus,
  BillingCycle,
} from '@/domain/types';
import { KEY_STEPS, PLANS, SOL_PRICE_USD, type Plan } from '@/lib/pricing';
import { isEmail, passwordProblem } from '@/lib/password';
import { FIXED_COSTS_USD, LAMPORTS_PER_TX, RENT_LAMPORTS_PER_ORDER, monthlyEquivalent, platformSeed } from './demo.platform';
import { GatewayError, type Gateway } from './gateway';

/**
 * DemoGateway — an in-browser stand-in for the Gateway.
 *
 * It plays the part of backend + on-chain program so the UI can be tried
 * without Phantom or services: it enforces the same role/state rules as the
 * Solana program (lib.rs) and answers with HATEOAS links, exactly like the
 * real Gateway is expected to. All data is SAMPLE data.
 */

export type DemoPersona = Party & { role: Role; roles: Role[]; email: string; description: string; orgId?: string };

export const DEMO_PERSONAS: DemoPersona[] = [
  { role: 'customer', roles: ['customer'], email: 'cliente@demo.example', wallet: '7xKpD3mQ9vR2sT8nW4yZ1bC6eF5gH3jL9aM2pN8qX4rS', name: 'Ferretería Don José', description: 'Cliente' },
  { role: 'finance', roles: ['finance'], email: 'finanzas@demo.example', orgId: 'org-demo', wallet: '4FnTq8wE2rY6uI1oP3aS5dF7gH9jK2lZ4xC6vB8nM1qW', name: 'Marta (Finanzas)', description: 'Finanzas' },
  { role: 'logistics', roles: ['logistics'], email: 'logistica@demo.example', orgId: 'org-demo', wallet: '9LgPz2xC4vB6nM8qW1eR3tY5uI7oP9aS2dF4gH6jK8lZ', name: 'Carlos (Logística)', description: 'Logística' },
  { role: 'manager', roles: ['manager'], email: 'gerencia@demo.example', orgId: 'org-demo', wallet: '2GrNc5vB7nM9qW2eR4tY6uI8oP1aS3dF5gH7jK9lZ2xC', name: 'Laura (Gerencia)', description: 'Gerencia' },
  { role: 'admin', roles: ['admin', 'manager'], email: 'admin@demo.example', orgId: 'org-demo', wallet: '8AdmQ2wE4rT6yU8iO1pA3sD5fG7hJ9kL2zX4cV6bN8mQ', name: 'Andrea (Administración)', description: 'Administración' },
  { role: 'legal', roles: ['legal'], email: 'legal@demo.example', orgId: 'org-demo', wallet: '6LgCz8xD2vB4nM6qW8eR1tY3uJ5oP7aS9dF2gH4jK6mN', name: 'Dra. Paula (Consultoría legal)', description: 'Consultoría legal' },
  { role: 'owner', roles: ['owner'], email: 'plataforma@demo.example', wallet: '3OwnP5aS7dF9gH2jK4lZ6xC8vB1nM3qW5eR7tY9uI2oP', name: 'Equipo Smart Orders', description: 'Plataforma' },
];

const OTHER_CUSTOMERS: Party[] = [
  { wallet: '5AlmE8sQ1wE3rT5yU7iO9pA2sD4fG6hJ8kL1zX3cV5bN', name: 'Almacén La Esquina' },
  { wallet: '3PanR6dW9eR1tY3uI5oP7aS9dF2gH4jK6lZ8xC1vB3nM', name: 'Panadería Rosa' },
  { wallet: '8ColS1mT4yU6iO8pA1sD3fG5hJ7kL9zX2cV4bN6mQ8wE', name: 'Colegio San Martín' },
  { wallet: '6CliN4sY7uI9oP2aS4dF6gH8jK1lZ3xC5vB7nM9qW1eR', name: 'Clínica del Sur' },
];

const LOGISTICS_ALT: Party = { wallet: '1TrpR3pU5iO7pA9sD2fG4hJ6kL8zX1cV3bN5mQ7wE9rT', name: 'Transporte Rápido SRL' };

const ITEMS: Array<[string, string, number, number]> = [
  ['Resmas de papel A4', '20 cajas de resmas para oficina', 60_000, 180_000],
  ['Sillas de oficina', 'Sillas ergonómicas con apoyabrazos', 250_000, 900_000],
  ['Herramientas de jardín', 'Palas, rastrillos y tijeras de podar', 40_000, 150_000],
  ['Pintura látex 20 L', 'Pintura blanca interior/exterior', 80_000, 320_000],
  ['Harina 000 x 50 kg', 'Bolsas de harina para panificación', 70_000, 260_000],
  ['Guantes descartables', 'Cajas de guantes de nitrilo talle M', 30_000, 120_000],
  ['Cables y enchufes', 'Rollo de cable 2,5 mm y enchufes', 45_000, 210_000],
  ['Útiles escolares', 'Cuadernos, lápices y carpetas', 50_000, 240_000],
  ['Tornillos y tarugos', 'Surtido de tornillería para obra', 20_000, 90_000],
  ['Artículos de limpieza', 'Lavandina, detergente y trapos', 25_000, 110_000],
];

const STORAGE_KEY = 'smart-orders-demo-v2';
const ACCOUNTS_KEY = 'smart-orders-demo-accounts-v1';
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const ACTIONS: Record<string, { from: OrderStatus; to: OrderStatus; role: Role; stamp: keyof Order['timestamps'] }> = {
  'mark-paid': { from: 'Created', to: 'Paid', role: 'finance', stamp: 'paidAt' },
  'mark-shipping': { from: 'Paid', to: 'Shipping', role: 'logistics', stamp: 'shippedAt' },
  'mark-delivered': { from: 'Shipping', to: 'Delivered', role: 'logistics', stamp: 'deliveredAt' },
  'mark-received': { from: 'Delivered', to: 'Received', role: 'customer', stamp: 'receivedAt' },
};

const ACTION_TITLE: Record<string, string> = {
  'mark-paid': 'Marcar como pagado',
  'mark-shipping': 'Marcar en camino',
  'mark-delivered': 'Marcar entregado',
  'mark-received': 'Confirmar recepción',
};

/* ---------- deterministic randomness for the seed ---------- */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
/** Keep only the proofs a «clave» plan seals. */
function keyProofs(proofs: Order['proofs']): Order['proofs'] {
  const out: Order['proofs'] = {};
  for (const k of KEY_STEPS) if (proofs[k]) out[k] = proofs[k];
  return out;
}

const ROLE_LABEL_ES: Record<Role, string> = {
  customer: 'Clientes',
  finance: 'Finanzas',
  logistics: 'Logística',
  manager: 'Gerencia',
  admin: 'Administración',
  legal: 'Consultoría legal',
  owner: 'Plataforma',
};

function fakeSignature(rand: () => number) {
  let s = '';
  for (let i = 0; i < 88; i++) s += B58[Math.floor(rand() * 58)];
  return s;
}

/** Log-normal-ish duration around a median, in ms. */
function duration(rand: () => number, medianHours: number, spread = 0.7) {
  const u = Math.max(1e-6, rand());
  const v = rand();
  const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  return Math.max(0.3, medianHours * Math.exp(z * spread)) * HOUR;
}

export type StoredOrder = Omit<Order, '_links'> & { orgId: string };

export function seedOrders(now = Date.now(), seed = 42, count = 170): StoredOrder[] {
  const rand = mulberry32(seed);
  const [customer, finance, logistics] = DEMO_PERSONAS;
  const customers = [customer, ...OTHER_CUSTOMERS];
  const orders: StoredOrder[] = [];

  for (let i = 0; i < count; i++) {
    // Slightly more orders in recent weeks (growth story).
    const ageDays = 95 * Math.pow(rand(), 1.25);
    const created = now - ageDays * DAY - rand() * 8 * HOUR;
    const [title, details, min, max] = ITEMS[Math.floor(rand() * ITEMS.length)];
    const buyer = rand() < 0.3 ? customer : customers[Math.floor(rand() * customers.length)];
    const recent = ageDays < 30;

    // Medians per stage (hours). Payment got slower lately: a story for managers.
    const stageMs = [
      duration(rand, recent ? 40 : 20),
      duration(rand, 18),
      duration(rand, 36, 0.5),
      duration(rand, 14),
    ];
    // ~6% of orders stall somewhere: they become "needs attention".
    const stallAt = rand() < 0.06 ? Math.floor(rand() * 4) : -1;

    const ts: Order['timestamps'] = { createdAt: new Date(created).toISOString() };
    const proofs: Order['proofs'] = { Created: fakeSignature(rand) };
    let status: OrderStatus = 'Created';
    let t = created;
    const steps: Array<[OrderStatus, keyof Order['timestamps']]> = [
      ['Paid', 'paidAt'],
      ['Shipping', 'shippedAt'],
      ['Delivered', 'deliveredAt'],
      ['Received', 'receivedAt'],
    ];
    for (let s = 0; s < steps.length; s++) {
      if (s === stallAt) break;
      t += stageMs[s];
      if (t > now) break;
      const [next, key] = steps[s];
      status = next;
      ts[key] = new Date(t).toISOString();
      proofs[next] = fakeSignature(rand);
    }

    orders.push({
      id: `ord-${(1000 + i).toString(36)}`,
      number: 0,
      title,
      details,
      amount: Math.round((min + rand() * (max - min)) / 500) * 500,
      status,
      parties: {
        customer: { wallet: buyer.wallet, name: buyer.name },
        finance: { wallet: finance.wallet, name: finance.name },
        logistics: rand() < 0.75 ? { wallet: logistics.wallet, name: logistics.name } : LOGISTICS_ALT,
      },
      timestamps: ts,
      proofs,
      orgId: 'org-demo',
    });
  }

  orders.sort((a, b) => a.timestamps.createdAt.localeCompare(b.timestamps.createdAt));
  orders.forEach((o, i) => (o.number = 1001 + i));
  return orders;
}

/* =====================================================================
   Accounts, organizations and billing (demo stand-in for the backend)
   ===================================================================== */

type DemoUser = {
  id: string;
  /** Hidden signing identity (embedded wallet). Personas reuse their wallet. */
  wallet: string;
  name: string;
  email: string;
  roles: Role[];
  orgId?: string;
  status: 'active' | 'invited' | 'disabled';
  salt?: string;
  hash?: string;
  /** Session version: bumping it signs every session out. */
  sv: number;
  failed: number;
  lockedUntil?: number;
  inviteToken?: string;
  inviteExpires?: number;
  persona?: boolean;
};

type DemoOrg = {
  id: string;
  name: string;
  planId: string;
  cycle: BillingCycle;
  status: SubscriptionStatus;
  trialEndsAt?: string;
  createdAt: string;
  periodStart: string;
  periodEnd: string;
  cancelAtPeriodEnd: boolean;
  paymentMethod?: Subscription['paymentMethod'];
  billing?: BillingDetails;
};

type StoredInvoice = Invoice & { orgId: string };
type StoredCheckout = CheckoutSession & { orgId: string; billing: BillingDetails };

type Accounts = {
  users: DemoUser[];
  orgs: DemoOrg[];
  invoices: StoredInvoice[];
  checkouts: StoredCheckout[];
};

const MAX_FAILED = 5;
const LOCK_MS = 15 * 60_000;
const INVITE_MS = 7 * DAY;
const TRIAL_DAYS = 14;
const ASSIGNABLE: Role[] = ['customer', 'finance', 'logistics', 'manager', 'admin', 'legal'];

function randomId(prefix: string) {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return prefix + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function randomWallet() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => B58[b % 58]).join('').slice(0, 44);
}

async function hashPassword(password: string, salt: string) {
  // Demo only: SHA-256 with a per-user salt so nothing is stored in clear text.
  // The real backend uses scrypt.
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function addMonths(iso: string, n: number) {
  const d = new Date(iso);
  d.setMonth(d.getMonth() + n);
  return d.toISOString();
}

function seedAccounts(now = Date.now()): Accounts {
  const users: DemoUser[] = DEMO_PERSONAS.map((p) => ({
    id: p.wallet,
    wallet: p.wallet,
    name: p.name,
    email: p.email,
    roles: [...p.roles],
    orgId: p.orgId,
    status: 'active',
    sv: 0,
    failed: 0,
    persona: true,
  }));
  const periodStart = new Date(now - 12 * DAY).toISOString();
  const org: DemoOrg = {
    id: 'org-demo',
    name: 'Comercial del Sur (ejemplo)',
    planId: 'profesional',
    cycle: 'monthly',
    status: 'active',
    createdAt: addMonths(periodStart, -6),
    periodStart,
    periodEnd: new Date(now + 18 * DAY).toISOString(),
    cancelAtPeriodEnd: false,
    paymentMethod: { brand: 'Visa', last4: '4242', provider: 'Pasarela de prueba', test: true },
    billing: { legalName: 'Comercial del Sur S.A. (ejemplo)', taxId: '30-00000000-0', taxCondition: 'Responsable inscripto', email: 'admin@demo.example' },
  };
  const invoices: StoredInvoice[] = [];
  for (let i = 6; i >= 1; i--) {
    invoices.push({
      id: `inv-demo-${i}`,
      number: `A-0001-${String(100 + 7 - i).padStart(8, '0')}`,
      date: addMonths(periodStart, -i + 1),
      description: 'Plan Profesional · mensual',
      amountUsd: 40,
      status: 'paid',
      billing: org.billing,
      organization: org.name,
      orgId: org.id,
    });
  }
  return { users, orgs: [org], invoices, checkouts: [] };
}


export class DemoGateway implements Gateway {
  readonly mode = 'demo' as const;
  private orders: StoredOrder[];
  private acc: Accounts;
  private challenges = new Set<string>();
  private readonly rand = mulberry32(Date.now() & 0xffff);

  constructor(
    private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null =
      typeof localStorage !== 'undefined' ? localStorage : null,
    private readonly latencyMs = 250,
  ) {
    this.orders = this.loadOrders();
    this.acc = this.loadAccounts();
  }

  /** Throw away changes and start again from the sample data. */
  reset() {
    this.storage?.removeItem(STORAGE_KEY);
    this.storage?.removeItem(ACCOUNTS_KEY);
    this.orders = this.loadOrders();
    this.acc = this.loadAccounts();
  }

  private loadOrders(): StoredOrder[] {
    const raw = this.storage?.getItem(STORAGE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        /* reseed */
      }
    }
    const seeded = seedOrders();
    this.storage?.setItem(STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }

  private loadAccounts(): Accounts {
    const raw = this.storage?.getItem(ACCOUNTS_KEY);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        /* reseed */
      }
    }
    const seeded = seedAccounts();
    this.storage?.setItem(ACCOUNTS_KEY, JSON.stringify(seeded));
    return seeded;
  }

  private save() {
    this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.orders));
    this.storage?.setItem(ACCOUNTS_KEY, JSON.stringify(this.acc));
  }

  private wait() {
    return new Promise((r) => setTimeout(r, this.latencyMs));
  }

  /* ---------------- sessions ---------------- */

  private tokenFor(u: DemoUser) {
    return `demo.${u.id}.${u.sv}`;
  }

  private sessionFor(u: DemoUser): Session {
    return {
      token: this.tokenFor(u),
      expiresAt: new Date(Date.now() + 8 * HOUR).toISOString(),
      identity: this.identityOf(u),
    };
  }

  /** Resolves the caller; rejects disabled people and revoked sessions. */
  private user(token: string): DemoUser {
    const m = token.match(/^demo\.(.+)\.(\d+)$/);
    const u = m ? this.acc.users.find((x) => x.id === m[1]) : undefined;
    if (!u || u.status !== 'active' || String(u.sv) !== m![2]) {
      throw new GatewayError('Tu sesión se cerró. Volvé a ingresar.', 401, 'UNAUTHENTICATED');
    }
    return u;
  }

  private require(u: DemoUser, role: Role) {
    if (!u.roles.includes(role)) throw new GatewayError('No tenés permiso para ver esto.', 403, 'FORBIDDEN');
  }

  private org(u: DemoUser) {
    const o = this.acc.orgs.find((x) => x.id === u.orgId);
    if (!o) throw new GatewayError('Tu usuario no pertenece a una empresa.', 403, 'NO_ORGANIZATION');
    return o;
  }

  private identityOf(u: DemoUser): Identity {
    const has = (r: Role) => u.roles.includes(r);
    const links: Links = {
      self: { href: '/identity/me', method: 'GET' },
      profile: { href: '/identity/me', method: 'POST', title: 'Mi perfil' },
      logout: { href: '/auth/logout', method: 'POST' },
    };
    if (has('customer') || has('finance') || has('logistics') || has('manager') || has('legal')) links.orders = { href: '/orders', method: 'GET' };
    if (has('legal') || has('manager')) links.audit = { href: '/audit/steps', method: 'GET', title: 'Historial' };
    if (has('customer')) links['create-order'] = { href: '/orders', method: 'POST', title: 'Hacer un pedido' };
    if (has('manager')) links.analytics = { href: '/analytics/orders', method: 'GET', title: 'Tablero' };
    if (has('admin')) {
      links.billing = { href: '/billing/subscription', method: 'GET', title: 'Mi plan' };
      links.team = { href: '/org/members', method: 'GET', title: 'Equipo' };
    }
    if (has('owner')) links.platform = { href: '/admin/platform/stats', method: 'GET', title: 'Plataforma' };
    const org = this.acc.orgs.find((o) => o.id === u.orgId);
    return {
      id: u.id,
      type: u.persona ? 'wallet' : 'account',
      name: u.name,
      email: u.email,
      organization: org ? { id: org.id, name: org.name } : undefined,
      roles: [...u.roles],
      _links: links,
    };
  }

  /* ---------------- auth ---------------- */

  async register(input: RegisterInput): Promise<Session> {
    await this.wait();
    const email = input.email.trim().toLowerCase();
    if (!input.name.trim()) throw new GatewayError('Escribí tu nombre.', 400, 'NAME_REQUIRED');
    if (!input.company.trim()) throw new GatewayError('Escribí el nombre de tu empresa.', 400, 'COMPANY_REQUIRED');
    if (!isEmail(email)) throw new GatewayError('Revisá el email.', 400, 'EMAIL_INVALID');
    const pw = passwordProblem(input.password);
    if (pw) throw new GatewayError(`La contraseña no sirve: ${pw.toLowerCase()}`, 400, 'PASSWORD_WEAK');
    if (this.acc.users.some((u) => u.email === email)) {
      throw new GatewayError('Ya existe una cuenta con ese email. Probá ingresar.', 409, 'EMAIL_TAKEN');
    }
    const now = new Date().toISOString();
    const chosen = PLANS.find((p) => p.id === input.plan && !p.custom) ?? PLANS.find((p) => p.highlighted)!;
    const planId = chosen.id;
    const trialEnd = new Date(Date.now() + TRIAL_DAYS * DAY).toISOString();
    const org: DemoOrg = {
      id: randomId('org-'),
      name: input.company.trim(),
      planId,
      cycle: chosen.annualOnly ? 'annual' : 'monthly',
      status: 'trial',
      trialEndsAt: trialEnd,
      createdAt: now,
      periodStart: now,
      periodEnd: trialEnd,
      cancelAtPeriodEnd: false,
    };
    const salt = randomId('');
    const user: DemoUser = {
      id: randomId('usr-'),
      wallet: randomWallet(),
      name: input.name.trim(),
      email,
      // In the small plans the owner does everything: charges and ships too.
      roles: chosen.staffRoles.includes('finance') ? ['admin', 'manager', 'customer'] : ['admin', 'manager', 'customer', 'finance', 'logistics'],
      orgId: org.id,
      status: 'active',
      salt,
      hash: await hashPassword(input.password, salt),
      sv: 0,
      failed: 0,
    };
    this.acc.orgs.push(org);
    this.acc.users.push(user);
    this.copySampleOrders(org.id, user, chosen);
    this.save();
    return this.sessionFor(user);
  }

  private planOf(orgId: string | undefined): Plan {
    const org = this.acc.orgs.find((o) => o.id === orgId);
    return PLANS.find((p) => p.id === org?.planId) ?? PLANS.find((p) => p.id === 'profesional')!;
  }

  /** Small plans («Uno», «Mini») seal only the two key steps: payment and receipt. */
  private sealsEvery(orgId: string | undefined) {
    return this.planOf(orgId).sealing === 'completo';
  }

  /**
   * Plan limits for internal people (customers are free and unlimited).
   * `newSeat`: the change adds one more internal person.
   */
  private checkPlanAllows(orgId: string | undefined, roles: Role[], newSeat: boolean) {
    const plan = this.planOf(orgId);
    const upgrade = PLANS.find((p) => !p.custom && roles.every((r) => r === 'customer' || (p.staffRoles as Role[]).includes(r)));
    const missing = roles.find((r) => r !== 'customer' && !(plan.staffRoles as Role[]).includes(r));
    if (missing) {
      throw new GatewayError(
        `Tu plan ${plan.name} no incluye personas de ${ROLE_LABEL_ES[missing]}.${upgrade ? ` Se suma desde el plan ${upgrade.name}.` : ''}`,
        403,
        'PLAN_ROLE',
      );
    }
    if (newSeat && typeof plan.users === 'number') {
      const staff = this.acc.users.filter(
        (x) => x.orgId === orgId && x.status !== 'disabled' && x.roles.some((r) => r !== 'customer'),
      ).length;
      if (staff >= plan.users) {
        throw new GatewayError(
          `Tu plan ${plan.name} incluye ${plan.users === 1 ? '1 persona' : `${plan.users} personas`}. Para sumar más, pasate a un plan más grande. Los clientes siempre son gratis.`,
          403,
          'PLAN_SEATS',
        );
      }
    }
  }

  /** New companies start with sample orders so the dashboard is not empty. */
  private copySampleOrders(orgId: string, owner: DemoUser, plan: Plan) {
    const sample = seedOrders(Date.now(), orgId.length * 7 + 3, 45);
    let n = Math.max(1000, ...this.orders.map((o) => o.number));
    for (const [i, o] of sample.entries()) {
      this.orders.push({
        ...o,
        id: `${orgId}-${i}`,
        number: ++n,
        orgId,
        parties: i % 4 === 0 ? { ...o.parties, customer: { wallet: owner.wallet, name: owner.name } } : o.parties,
        proofs: plan.sealing === 'completo' ? o.proofs : keyProofs(o.proofs),
      });
    }
  }

  async loginWithPassword(input: { email: string; password: string }): Promise<Session> {
    await this.wait();
    const generic = new GatewayError('El email o la contraseña no son correctos.', 401, 'AUTH_FAILED');
    const u = this.acc.users.find((x) => x.email === input.email.trim().toLowerCase());
    if (!u || !u.hash || !u.salt) throw generic;
    if (u.lockedUntil && u.lockedUntil > Date.now()) {
      const min = Math.ceil((u.lockedUntil - Date.now()) / 60_000);
      throw new GatewayError(`Por seguridad bloqueamos el ingreso. Probá de nuevo en ${min} minutos.`, 423, 'ACCOUNT_LOCKED');
    }
    if (u.status !== 'active') throw generic;
    if ((await hashPassword(input.password, u.salt)) !== u.hash) {
      u.failed += 1;
      if (u.failed >= MAX_FAILED) {
        u.lockedUntil = Date.now() + LOCK_MS;
        u.failed = 0;
      }
      this.save();
      throw generic;
    }
    u.failed = 0;
    u.lockedUntil = undefined;
    this.save();
    return this.sessionFor(u);
  }

  async requestPasswordReset(_email: string) {
    await this.wait();
    // Same answer whether the email exists or not (no account enumeration).
  }

  async requestChallenge(wallet: string): Promise<Challenge> {
    await this.wait();
    const challenge = `Smart Orders — iniciar sesión\nwallet: ${wallet}\nnonce: ${Math.floor(this.rand() * 1e12).toString(36)}`;
    this.challenges.add(challenge);
    return {
      challenge,
      expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
      _links: { sign: { href: '/auth/login', method: 'POST' } },
    };
  }

  async login(input: { publicKey: string; message: string; signature: string }): Promise<Session> {
    await this.wait();
    const u = this.acc.users.find((x) => x.wallet === input.publicKey && x.status === 'active');
    const validSig = input.signature === `demo-signature:${input.publicKey}:${input.message}`;
    if (!u || !validSig || !this.challenges.delete(input.message)) {
      throw new GatewayError('No pudimos verificar tu identidad.', 401, 'AUTH_FAILED');
    }
    return this.sessionFor(u);
  }

  async me(token: string) {
    return this.identityOf(this.user(token));
  }

  async updateProfile(token: string, input: { name?: string; email?: string }) {
    await this.wait();
    const u = this.user(token);
    if (input.name !== undefined) {
      if (!input.name.trim()) throw new GatewayError('El nombre no puede quedar vacío.', 400, 'NAME_REQUIRED');
      u.name = input.name.trim();
    }
    if (input.email !== undefined) {
      const email = input.email.trim().toLowerCase();
      if (!isEmail(email)) throw new GatewayError('Revisá el email.', 400, 'EMAIL_INVALID');
      if (this.acc.users.some((x) => x.email === email && x.id !== u.id)) {
        throw new GatewayError('Ese email ya lo usa otra persona.', 409, 'EMAIL_TAKEN');
      }
      u.email = email;
    }
    // Keep names on orders in sync (display only).
    for (const o of this.orders) {
      for (const k of ['customer', 'finance', 'logistics'] as const) {
        if (o.parties[k].wallet === u.wallet) o.parties[k] = { ...o.parties[k], name: u.name };
      }
    }
    this.save();
    return this.identityOf(u);
  }

  async changePassword(token: string, input: { current: string; next: string }) {
    await this.wait();
    const u = this.user(token);
    if (!u.hash || !u.salt) {
      throw new GatewayError('Las cuentas de ejemplo no tienen contraseña. Creá tu propia cuenta para probarlo.', 400, 'NO_PASSWORD');
    }
    if ((await hashPassword(input.current, u.salt)) !== u.hash) {
      throw new GatewayError('La contraseña actual no es correcta.', 400, 'WRONG_PASSWORD');
    }
    const pw = passwordProblem(input.next);
    if (pw) throw new GatewayError(`La contraseña nueva no sirve: ${pw.toLowerCase()}`, 400, 'PASSWORD_WEAK');
    u.salt = randomId('');
    u.hash = await hashPassword(input.next, u.salt);
    u.sv += 1; // every other session is signed out
    this.save();
    return this.sessionFor(u);
  }

  async acceptInvite(input: { token: string; password: string; name?: string }) {
    await this.wait();
    const u = this.acc.users.find((x) => x.inviteToken === input.token);
    if (!u || u.status !== 'invited' || !u.inviteExpires || u.inviteExpires < Date.now()) {
      throw new GatewayError('La invitación no es válida o ya venció. Pedile una nueva a tu administrador.', 400, 'INVITE_INVALID');
    }
    const pw = passwordProblem(input.password);
    if (pw) throw new GatewayError(`La contraseña no sirve: ${pw.toLowerCase()}`, 400, 'PASSWORD_WEAK');
    if (input.name?.trim()) u.name = input.name.trim();
    u.salt = randomId('');
    u.hash = await hashPassword(input.password, u.salt);
    u.status = 'active';
    u.inviteToken = undefined;
    u.inviteExpires = undefined;
    this.save();
    return this.sessionFor(u);
  }

  /** Demo-only helper: who an invitation is for (the real backend shows it on the invite page). */
  inviteInfo(token: string) {
    const u = this.acc.users.find((x) => x.inviteToken === token && x.status === 'invited');
    if (!u) return null;
    const org = this.acc.orgs.find((o) => o.id === u.orgId);
    return { name: u.name, email: u.email, organization: org?.name ?? '' };
  }

  /* ---------------- orders ---------------- */

  private canSee(u: DemoUser, o: StoredOrder) {
    if ((u.roles.includes('manager') || u.roles.includes('legal')) && o.orgId === u.orgId) return true;
    if (u.roles.includes('customer') && o.parties.customer.wallet === u.wallet) return true;
    if (u.roles.includes('finance') && o.parties.finance.wallet === u.wallet) return true;
    if (u.roles.includes('logistics') && o.parties.logistics.wallet === u.wallet) return true;
    return false;
  }

  /** Mirrors the on-chain checks: state + has_one signer. */
  private allowed(u: DemoUser, o: StoredOrder, rel: string) {
    const a = ACTIONS[rel];
    if (!a || o.status !== a.from || !u.roles.includes(a.role)) return false;
    return o.parties[a.role as 'customer' | 'finance' | 'logistics'].wallet === u.wallet;
  }

  private present(u: DemoUser, o: StoredOrder): Order {
    const _links: Links = { self: { href: `/orders/${o.id}`, method: 'GET' } };
    for (const rel of Object.keys(ACTIONS)) {
      if (this.allowed(u, o, rel)) {
        _links[rel] = { href: `/orders/${o.id}/${rel}`, method: 'POST', title: ACTION_TITLE[rel] };
      }
    }
    const { orgId: _org, ...rest } = o;
    return { ...rest, _links };
  }

  async listOrders(token: string) {
    await this.wait();
    const u = this.user(token);
    return this.orders
      .filter((o) => this.canSee(u, o))
      .map((o) => this.present(u, o))
      .reverse();
  }

  async getOrder(token: string, id: string) {
    await this.wait();
    const u = this.user(token);
    const o = this.orders.find((x) => x.id === id);
    if (!o || !this.canSee(u, o)) throw new GatewayError('No encontramos ese pedido.', 404, 'NOT_FOUND');
    return this.present(u, o);
  }

  async directory(token: string): Promise<Directory> {
    const u = this.user(token);
    const staff = (role: Role) =>
      this.acc.users
        .filter((x) => x.status === 'active' && x.roles.includes(role) && (x.orgId === u.orgId || x.orgId === 'org-demo'))
        .sort((a, b) => Number(b.orgId === u.orgId) - Number(a.orgId === u.orgId))
        .map((x) => ({ wallet: x.wallet, name: x.orgId === u.orgId || u.orgId === 'org-demo' ? x.name : `${x.name} · ejemplo` }));
    const logistics = staff('logistics');
    if (u.orgId === 'org-demo' || !u.orgId) logistics.push(LOGISTICS_ALT);
    return { finance: staff('finance'), logistics };
  }

  async createOrder(token: string, input: NewOrderInput & { finance: string; logistics: string }) {
    await this.wait();
    const u = this.user(token);
    if (!u.roles.includes('customer')) throw new GatewayError('No tenés permiso para hacer pedidos.', 403, 'FORBIDDEN');
    if (!input.title.trim() || input.title.length > 100) throw new GatewayError('Revisá el nombre del pedido.', 400, 'TITLE_INVALID');
    if (input.details.length > 280) throw new GatewayError('La descripción es demasiado larga.', 400, 'DETAILS_TOO_LONG');
    if (!(input.amount > 0)) throw new GatewayError('El monto tiene que ser mayor a cero.', 400, 'AMOUNT_INVALID');

    const dir = await this.directory(token);
    const finance = dir.finance.find((x) => x.wallet === input.finance);
    const logistics = dir.logistics.find((x) => x.wallet === input.logistics);
    if (!finance || !logistics) throw new GatewayError('Elegí quién gestiona el pedido.', 400, 'PARTIES_INVALID');

    const order: StoredOrder = {
      id: `ord-${Date.now().toString(36)}`,
      number: Math.max(1000, ...this.orders.map((o) => o.number)) + 1,
      title: input.title.trim(),
      details: input.details.trim(),
      amount: Math.round(input.amount),
      status: 'Created',
      parties: { customer: { wallet: u.wallet, name: u.name }, finance, logistics },
      timestamps: { createdAt: new Date().toISOString() },
      proofs: this.sealsEvery(u.orgId) ? { Created: fakeSignature(this.rand) } : {},
      orgId: u.orgId ?? 'org-demo',
    };
    this.orders.push(order);
    this.save();
    return this.present(u, order);
  }

  async follow(token: string, link: Link) {
    await this.wait();
    const u = this.user(token);
    const m = link.href.match(/^\/orders\/([^/]+)\/([a-z-]+)$/);
    if (!m || link.method !== 'POST') throw new GatewayError('Acción desconocida.', 400, 'UNKNOWN_ACTION');
    const [, id, rel] = m;
    const o = this.orders.find((x) => x.id === id);
    if (!o || !this.canSee(u, o)) throw new GatewayError('No encontramos ese pedido.', 404, 'NOT_FOUND');
    if (!this.allowed(u, o, rel)) {
      throw new GatewayError('El estado actual del pedido no permite este paso.', 409, 'INVALID_STATE');
    }
    const a = ACTIONS[rel];
    o.status = a.to;
    o.timestamps[a.stamp] = new Date().toISOString();
    if (this.sealsEvery(o.orgId) || (KEY_STEPS as readonly string[]).includes(a.to)) o.proofs[a.to] = fakeSignature(this.rand);
    this.save();
    return this.present(u, o);
  }

  /* ---------------- billing ---------------- */

  private refreshOrg(org: DemoOrg) {
    const now = Date.now();
    if (org.status === 'trial' && org.trialEndsAt && new Date(org.trialEndsAt).getTime() < now) org.status = 'past_due';
    if (org.status === 'active' && new Date(org.periodEnd).getTime() < now) {
      if (org.cancelAtPeriodEnd) org.status = 'canceled';
      else {
        // Auto-renew with the saved (test) payment method.
        const plan = PLANS.find((p) => p.id === org.planId)!;
        org.periodStart = org.periodEnd;
        org.periodEnd = addMonths(org.periodStart, org.cycle === 'annual' ? 12 : 1);
        this.acc.invoices.push(this.makeInvoice(org, plan.name, org.cycle, org.cycle === 'annual' ? plan.monthlyUsd * 10 : plan.monthlyUsd, 'paid'));
      }
    }
  }

  private makeInvoice(org: DemoOrg, planName: string, cycle: BillingCycle, amount: number, status: Invoice['status']): StoredInvoice {
    const seq = this.acc.invoices.length + 101;
    return {
      id: randomId('inv-'),
      number: `A-0001-${String(seq).padStart(8, '0')}`,
      date: new Date().toISOString(),
      description: `Plan ${planName} · ${cycle === 'annual' ? 'anual' : 'mensual'}`,
      amountUsd: amount,
      status,
      billing: org.billing,
      organization: org.name,
      orgId: org.id,
    };
  }

  private orgOrders(orgId: string) {
    return this.orders.filter((o) => o.orgId === orgId);
  }

  private transitionsBetween(orders: StoredOrder[], from: number, to: number) {
    let n = 0;
    for (const o of orders) {
      for (const t of Object.values(o.timestamps)) {
        const ms = t ? new Date(t).getTime() : NaN;
        if (ms >= from && ms <= to) n++;
      }
    }
    return n;
  }

  async subscription(token: string): Promise<Subscription> {
    await this.wait();
    const u = this.user(token);
    this.require(u, 'admin');
    const org = this.org(u);
    this.refreshOrg(org);
    this.save();

    const start = new Date(org.periodStart).getTime();
    const now = Date.now();
    const orders = this.orgOrders(org.id);
    const inPeriod = orders.filter((o) => new Date(o.timestamps.createdAt).getTime() >= start).length;
    const tx = this.transitionsBetween(orders, start, now);

    const history: Subscription['history'] = [];
    // Only months (and orders) since the company joined: sample orders copied at sign-up are backdated.
    const joined = new Date(org.createdAt).getTime();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(1);
      d.setHours(0, 0, 0, 0);
      d.setMonth(d.getMonth() - i);
      const end = new Date(d);
      end.setMonth(end.getMonth() + 1);
      if (end.getTime() <= joined) continue;
      const from = Math.max(d.getTime(), joined);
      const inMonth = orders.filter((o) => {
        const t = new Date(o.timestamps.createdAt).getTime();
        return t >= from && t < end.getTime();
      });
      const paid = this.acc.invoices
        .filter((x) => x.orgId === org.id && x.status === 'paid')
        .filter((x) => {
          const t = new Date(x.date).getTime();
          return t >= d.getTime() && t < end.getTime();
        })
        .reduce((a, x) => a + x.amountUsd, 0);
      history.push({
        month: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        orders: inMonth.length,
        avgOrderAmount: inMonth.length ? inMonth.reduce((a, o) => a + o.amount, 0) / inMonth.length : 0,
        paidUsd: paid,
      });
    }

    const links: Links = {
      self: { href: '/billing/subscription', method: 'GET' },
      checkout: { href: '/billing/checkout', method: 'POST', title: 'Cambiar o pagar el plan' },
      invoices: { href: '/billing/invoices', method: 'GET' },
    };
    if (org.status !== 'canceled' && !org.cancelAtPeriodEnd) links.cancel = { href: '/billing/subscription/cancel', method: 'POST' };
    if (org.cancelAtPeriodEnd && org.status !== 'canceled') links.resume = { href: '/billing/subscription/resume', method: 'POST' };

    return {
      organization: { id: org.id, name: org.name },
      planId: org.planId,
      cycle: org.cycle,
      status: org.status,
      trialEndsAt: org.trialEndsAt,
      currentPeriodStart: org.periodStart,
      currentPeriodEnd: org.periodEnd,
      cancelAtPeriodEnd: org.cancelAtPeriodEnd,
      paymentMethod: org.paymentMethod,
      usage: {
        orders: inPeriod,
        users: this.acc.users.filter((x) => x.orgId === org.id && x.status === 'active').length,
      },
      networkCostUsd: (tx * LAMPORTS_PER_TX * SOL_PRICE_USD) / 1e9,
      history,
      billing: org.billing,
      _links: links,
    };
  }

  async invoices(token: string) {
    await this.wait();
    const u = this.user(token);
    this.require(u, 'admin');
    const org = this.org(u);
    return this.acc.invoices
      .filter((x) => x.orgId === org.id)
      .sort((a, b) => b.date.localeCompare(a.date))
      .map(({ orgId: _o, ...inv }) => inv);
  }

  async invoice(token: string, id: string) {
    const u = this.user(token);
    this.require(u, 'admin');
    const org = this.org(u);
    const inv = this.acc.invoices.find((x) => x.id === id && x.orgId === org.id);
    if (!inv) throw new GatewayError('No encontramos esa factura.', 404, 'NOT_FOUND');
    const { orgId: _o, ...rest } = inv;
    return rest;
  }

  async startCheckout(token: string, req: CheckoutRequest): Promise<CheckoutSession> {
    await this.wait();
    const u = this.user(token);
    this.require(u, 'admin');
    const org = this.org(u);
    const plan = PLANS.find((p) => p.id === req.planId);
    if (!plan) throw new GatewayError('Elegí un plan.', 400, 'PLAN_INVALID');
    if (plan.custom) throw new GatewayError('El plan Empresa se contrata hablando con ventas.', 400, 'SALES_REQUIRED');
    if (plan.annualOnly && req.cycle !== 'annual') {
      throw new GatewayError(`El plan ${plan.name} se paga una vez por año.`, 400, 'ANNUAL_ONLY');
    }
    if (!req.billing.legalName.trim()) throw new GatewayError('Escribí el nombre o la razón social para la factura.', 400, 'BILLING_NAME');
    if (!isEmail(req.billing.email)) throw new GatewayError('Revisá el email de facturación.', 400, 'BILLING_EMAIL');
    const amount = req.cycle === 'annual' ? plan.monthlyUsd * 10 : plan.monthlyUsd;
    const id = randomId('cs_');
    const session: StoredCheckout = {
      id,
      planId: plan.id,
      cycle: req.cycle,
      amountUsd: amount,
      status: 'open',
      redirectUrl: `#/pago-prueba?s=${id}`,
      orgId: org.id,
      billing: { ...req.billing, email: req.billing.email.trim().toLowerCase() },
    };
    this.acc.checkouts.push(session);
    this.save();
    const { orgId: _o, billing: _b, ...out } = session;
    return out;
  }

  async checkoutStatus(token: string, id: string) {
    const u = this.user(token);
    this.require(u, 'admin');
    const s = this.acc.checkouts.find((x) => x.id === id && x.orgId === u.orgId);
    if (!s) throw new GatewayError('No encontramos ese pago.', 404, 'NOT_FOUND');
    const { orgId: _o, billing: _b, ...out } = s;
    return out;
  }

  /**
   * Demo-only: what the payment provider's webhook would do.
   * The real flow never passes card data through this app.
   */
  async completeTestPayment(token: string, id: string, approve: boolean) {
    await this.wait();
    const u = this.user(token);
    this.require(u, 'admin');
    const s = this.acc.checkouts.find((x) => x.id === id && x.orgId === u.orgId);
    if (!s || s.status !== 'open') throw new GatewayError('Este pago ya se procesó.', 409, 'CHECKOUT_CLOSED');
    const org = this.org(u);
    const plan = PLANS.find((p) => p.id === s.planId)!;
    if (!approve) {
      s.status = 'rejected';
      this.save();
      return;
    }
    org.planId = plan.id;
    org.cycle = s.cycle;
    org.status = 'active';
    org.trialEndsAt = undefined;
    org.cancelAtPeriodEnd = false;
    org.periodStart = new Date().toISOString();
    org.periodEnd = addMonths(org.periodStart, s.cycle === 'annual' ? 12 : 1);
    org.billing = s.billing;
    org.paymentMethod = { brand: 'Visa', last4: '4242', provider: 'Pasarela de prueba', test: true };
    const inv = this.makeInvoice(org, plan.name, s.cycle, s.amountUsd, 'paid');
    this.acc.invoices.push(inv);
    s.status = 'approved';
    s.invoiceId = inv.id;
    this.save();
  }

  async cancelSubscription(token: string) {
    const u = this.user(token);
    this.require(u, 'admin');
    const org = this.org(u);
    if (org.status === 'trial' || org.status === 'past_due') org.status = 'canceled';
    else org.cancelAtPeriodEnd = true;
    this.save();
    return this.subscription(token);
  }

  async resumeSubscription(token: string) {
    const u = this.user(token);
    this.require(u, 'admin');
    const org = this.org(u);
    org.cancelAtPeriodEnd = false;
    this.save();
    return this.subscription(token);
  }

  /* ---------------- team ---------------- */

  private memberOf(x: DemoUser): Member {
    return { id: x.id, name: x.name, email: x.email, roles: [...x.roles], status: x.status };
  }

  async members(token: string) {
    await this.wait();
    const u = this.user(token);
    this.require(u, 'admin');
    return this.acc.users.filter((x) => x.orgId === u.orgId).map((x) => this.memberOf(x));
  }

  async invite(token: string, input: { name: string; email: string; role: Role }) {
    await this.wait();
    const u = this.user(token);
    this.require(u, 'admin');
    const email = input.email.trim().toLowerCase();
    if (!input.name.trim()) throw new GatewayError('Escribí el nombre de la persona.', 400, 'NAME_REQUIRED');
    if (!isEmail(email)) throw new GatewayError('Revisá el email.', 400, 'EMAIL_INVALID');
    if (!ASSIGNABLE.includes(input.role)) throw new GatewayError('Elegí qué va a hacer esa persona.', 400, 'ROLE_INVALID');
    if (this.acc.users.some((x) => x.email === email)) throw new GatewayError('Ya hay una cuenta con ese email.', 409, 'EMAIL_TAKEN');
    if (input.role !== 'customer') this.checkPlanAllows(u.orgId, [input.role], true);
    const token_ = randomId('inv_');
    const m: DemoUser = {
      id: randomId('usr-'),
      wallet: randomWallet(),
      name: input.name.trim(),
      email,
      roles: [input.role],
      orgId: u.orgId,
      status: 'invited',
      sv: 0,
      failed: 0,
      inviteToken: token_,
      inviteExpires: Date.now() + INVITE_MS,
    };
    this.acc.users.push(m);
    this.save();
    return { ...this.memberOf(m), inviteUrl: `#/invitacion?token=${token_}` };
  }

  private adminsLeft(orgId: string | undefined, except?: string) {
    return this.acc.users.filter((x) => x.orgId === orgId && x.status === 'active' && x.roles.includes('admin') && x.id !== except).length;
  }

  async updateMember(token: string, id: string, input: { roles: Role[] }) {
    await this.wait();
    const u = this.user(token);
    this.require(u, 'admin');
    const m = this.acc.users.find((x) => x.id === id && x.orgId === u.orgId);
    if (!m) throw new GatewayError('No encontramos a esa persona.', 404, 'NOT_FOUND');
    const roles = [...new Set(input.roles)].filter((r) => ASSIGNABLE.includes(r));
    if (!roles.length) throw new GatewayError('Elegí al menos un permiso.', 400, 'ROLES_REQUIRED');
    const added = roles.filter((r) => r !== 'customer' && !m.roles.includes(r));
    if (added.length) this.checkPlanAllows(u.orgId, added, !m.roles.some((r) => r !== 'customer'));
    if (m.roles.includes('admin') && !roles.includes('admin') && this.adminsLeft(u.orgId, m.id) === 0) {
      throw new GatewayError('Tiene que quedar al menos una persona que administre la empresa.', 409, 'LAST_ADMIN');
    }
    m.roles = roles;
    m.sv += 1; // permissions changed: the person signs in again with the new ones
    this.save();
    return this.memberOf(m);
  }

  async removeMember(token: string, id: string) {
    await this.wait();
    const u = this.user(token);
    this.require(u, 'admin');
    if (id === u.id) throw new GatewayError('No podés quitarte el acceso a vos mismo.', 409, 'SELF_REMOVE');
    const m = this.acc.users.find((x) => x.id === id && x.orgId === u.orgId);
    if (!m) throw new GatewayError('No encontramos a esa persona.', 404, 'NOT_FOUND');
    if (m.roles.includes('admin') && this.adminsLeft(u.orgId, m.id) === 0) {
      throw new GatewayError('Tiene que quedar al menos una persona que administre la empresa.', 409, 'LAST_ADMIN');
    }
    m.status = 'disabled';
    m.inviteToken = undefined;
    m.sv += 1;
    this.save();
  }

  /* ---------------- platform owner ---------------- */

  async platformStats(token: string): Promise<PlatformStats> {
    await this.wait();
    const u = this.user(token);
    this.require(u, 'owner');
    const now = Date.now();
    const live: PlatformOrg[] = this.acc.orgs.map((org) => {
      this.refreshOrg(org);
      const plan = PLANS.find((p) => p.id === org.planId)!;
      const orders = this.orgOrders(org.id);
      const monthStart = new Date(now);
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);
      const thisMonth = orders.filter((o) => new Date(o.timestamps.createdAt).getTime() >= monthStart.getTime());
      const paying = org.status === 'active' || org.status === 'past_due';
      return {
        id: org.id,
        name: org.name,
        planId: org.planId,
        cycle: org.cycle,
        status: org.status,
        createdAt: org.createdAt,
        users: this.acc.users.filter((x) => x.orgId === org.id && x.status === 'active').length,
        ordersThisMonth: thisMonth.length,
        includedOrders: plan.includedOrders,
        mrrUsd: paying ? monthlyEquivalent(org.planId, org.cycle) : 0,
        txThisMonth: this.transitionsBetween(orders, monthStart.getTime(), now),
        openOrders: orders.filter((o) => o.status !== 'Received' && o.status !== 'Canceled').length,
      };
    });
    const { orgs, months } = platformSeed(now, live);
    return {
      orgs,
      months,
      network: { lamportsPerTx: LAMPORTS_PER_TX, rentLamportsPerOrder: RENT_LAMPORTS_PER_ORDER },
      fixedCostsUsd: FIXED_COSTS_USD,
    };
  }
}
