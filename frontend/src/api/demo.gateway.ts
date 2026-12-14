import type {
  Challenge,
  Directory,
  Identity,
  Link,
  Links,
  NewOrderInput,
  Order,
  OrderStatus,
  Party,
  Role,
  Session,
} from '@/domain/types';
import { GatewayError, type Gateway } from './gateway';

/**
 * DemoGateway — an in-browser stand-in for the Gateway.
 *
 * It plays the part of backend + on-chain program so the UI can be tried
 * without Phantom or services: it enforces the same role/state rules as the
 * Solana program (lib.rs) and answers with HATEOAS links, exactly like the
 * real Gateway is expected to. All data is SAMPLE data.
 */

export type DemoPersona = Party & { role: Role; description: string };

export const DEMO_PERSONAS: DemoPersona[] = [
  { role: 'customer', wallet: '7xKpD3mQ9vR2sT8nW4yZ1bC6eF5gH3jL9aM2pN8qX4rS', name: 'Ferretería Don José', description: 'Cliente' },
  { role: 'finance', wallet: '4FnTq8wE2rY6uI1oP3aS5dF7gH9jK2lZ4xC6vB8nM1qW', name: 'Marta (Finanzas)', description: 'Finanzas' },
  { role: 'logistics', wallet: '9LgPz2xC4vB6nM8qW1eR3tY5uI7oP9aS2dF4gH6jK8lZ', name: 'Carlos (Logística)', description: 'Logística' },
  { role: 'manager', wallet: '2GrNc5vB7nM9qW2eR4tY6uI8oP1aS3dF5gH7jK9lZ2xC', name: 'Laura (Gerencia)', description: 'Gerencia' },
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

const STORAGE_KEY = 'smart-orders-demo-v1';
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

type StoredOrder = Omit<Order, '_links'>;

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
    });
  }

  orders.sort((a, b) => a.timestamps.createdAt.localeCompare(b.timestamps.createdAt));
  orders.forEach((o, i) => (o.number = 1001 + i));
  return orders;
}

export class DemoGateway implements Gateway {
  readonly mode = 'demo' as const;
  private orders: StoredOrder[];
  private challenges = new Set<string>();
  private readonly rand = mulberry32(Date.now() & 0xffff);

  constructor(
    private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null =
      typeof localStorage !== 'undefined' ? localStorage : null,
    private readonly latencyMs = 250,
  ) {
    this.orders = this.load();
  }

  /** Throw away changes and start again from the sample data. */
  reset() {
    this.storage?.removeItem(STORAGE_KEY);
    this.orders = this.load();
  }

  private load(): StoredOrder[] {
    const raw = this.storage?.getItem(STORAGE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch {
        /* fall through and reseed */
      }
    }
    const seeded = seedOrders();
    this.storage?.setItem(STORAGE_KEY, JSON.stringify(seeded));
    return seeded;
  }

  private save() {
    this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.orders));
  }

  private wait() {
    return new Promise((r) => setTimeout(r, this.latencyMs));
  }

  private persona(token: string): DemoPersona {
    const wallet = token.startsWith('demo.') ? token.slice(5) : '';
    const p = DEMO_PERSONAS.find((x) => x.wallet === wallet);
    if (!p) throw new GatewayError('Tu sesión venció. Volvé a entrar.', 401, 'UNAUTHENTICATED');
    return p;
  }

  private identityOf(p: DemoPersona): Identity {
    const links: Links = {
      self: { href: '/identity/me', method: 'GET' },
      orders: { href: '/orders', method: 'GET' },
      logout: { href: '/auth/logout', method: 'POST' },
    };
    if (p.role === 'customer') links['create-order'] = { href: '/orders', method: 'POST', title: 'Hacer un pedido' };
    if (p.role === 'manager') links.analytics = { href: '/analytics/orders', method: 'GET', title: 'Tablero' };
    return { id: p.wallet, type: 'wallet', name: p.name, roles: [p.role], _links: links };
  }

  private canSee(p: DemoPersona, o: StoredOrder) {
    switch (p.role) {
      case 'manager':
        return true;
      case 'customer':
        return o.parties.customer.wallet === p.wallet;
      case 'finance':
        return o.parties.finance.wallet === p.wallet;
      case 'logistics':
        return o.parties.logistics.wallet === p.wallet;
    }
  }

  /** Mirrors the on-chain checks: state + has_one signer. */
  private allowed(p: DemoPersona, o: StoredOrder, rel: string) {
    const a = ACTIONS[rel];
    if (!a || o.status !== a.from || p.role !== a.role) return false;
    return o.parties[a.role as 'customer' | 'finance' | 'logistics'].wallet === p.wallet;
  }

  private present(p: DemoPersona, o: StoredOrder): Order {
    const _links: Links = { self: { href: `/orders/${o.id}`, method: 'GET' } };
    for (const rel of Object.keys(ACTIONS)) {
      if (this.allowed(p, o, rel)) {
        _links[rel] = { href: `/orders/${o.id}/${rel}`, method: 'POST', title: ACTION_TITLE[rel] };
      }
    }
    return { ...o, _links };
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
    const p = DEMO_PERSONAS.find((x) => x.wallet === input.publicKey);
    const validSig = input.signature === `demo-signature:${input.publicKey}:${input.message}`;
    if (!p || !validSig || !this.challenges.delete(input.message)) {
      throw new GatewayError('No pudimos verificar tu identidad.', 401, 'AUTH_FAILED');
    }
    return {
      token: `demo.${p.wallet}`,
      expiresAt: new Date(Date.now() + 8 * HOUR).toISOString(),
      identity: this.identityOf(p),
    };
  }

  async me(token: string) {
    return this.identityOf(this.persona(token));
  }

  async listOrders(token: string) {
    await this.wait();
    const p = this.persona(token);
    return this.orders
      .filter((o) => this.canSee(p, o))
      .map((o) => this.present(p, o))
      .reverse();
  }

  async getOrder(token: string, id: string) {
    await this.wait();
    const p = this.persona(token);
    const o = this.orders.find((x) => x.id === id);
    if (!o || !this.canSee(p, o)) throw new GatewayError('No encontramos ese pedido.', 404, 'NOT_FOUND');
    return this.present(p, o);
  }

  async directory(token: string): Promise<Directory> {
    this.persona(token);
    const [, finance, logistics] = DEMO_PERSONAS;
    return {
      finance: [{ wallet: finance.wallet, name: finance.name }],
      logistics: [{ wallet: logistics.wallet, name: logistics.name }, LOGISTICS_ALT],
    };
  }

  async createOrder(token: string, input: NewOrderInput & { finance: string; logistics: string }) {
    await this.wait();
    const p = this.persona(token);
    if (p.role !== 'customer') throw new GatewayError('Solo un cliente puede hacer pedidos.', 403, 'FORBIDDEN');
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
      parties: { customer: { wallet: p.wallet, name: p.name }, finance, logistics },
      timestamps: { createdAt: new Date().toISOString() },
      proofs: { Created: fakeSignature(this.rand) },
    };
    this.orders.push(order);
    this.save();
    return this.present(p, order);
  }

  async follow(token: string, link: Link) {
    await this.wait();
    const p = this.persona(token);
    const m = link.href.match(/^\/orders\/([^/]+)\/([a-z-]+)$/);
    if (!m || link.method !== 'POST') throw new GatewayError('Acción desconocida.', 400, 'UNKNOWN_ACTION');
    const [, id, rel] = m;
    const o = this.orders.find((x) => x.id === id);
    if (!o || !this.canSee(p, o)) throw new GatewayError('No encontramos ese pedido.', 404, 'NOT_FOUND');
    if (!this.allowed(p, o, rel)) {
      throw new GatewayError('El estado actual del pedido no permite este paso.', 409, 'INVALID_STATE');
    }
    const a = ACTIONS[rel];
    o.status = a.to;
    o.timestamps[a.stamp] = new Date().toISOString();
    o.proofs[a.to] = fakeSignature(this.rand);
    this.save();
    return this.present(p, o);
  }
}
