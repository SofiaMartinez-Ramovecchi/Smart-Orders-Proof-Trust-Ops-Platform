import type { Pool } from 'pg';
import type { Order, OrdersRepository } from '@/orders/domain';

type OrderRow = {
  id: string;
  org_id: string;
  number: number;
  title: string;
  details: string;
  amount: string; // numeric arrives as string
  status: Order['status'];
  parties: Order['parties'];
  timestamps: Order['timestamps'];
  proofs: Order['proofs'];
};

/** jsonb sorts keys; the API returns steps in workflow order, as the in-memory store does. */
const STEP_ORDER: Order['status'][] = ['Created', 'Paid', 'Shipping', 'Delivered', 'Received', 'Canceled'];
const TIME_ORDER: (keyof Order['timestamps'])[] = ['createdAt', 'paidAt', 'shippedAt', 'deliveredAt', 'receivedAt'];

function ordered<K extends string, V>(obj: Partial<Record<K, V>>, keys: K[]): Partial<Record<K, V>> {
  const out: Partial<Record<K, V>> = {};
  for (const k of keys) if (obj[k] !== undefined) out[k] = obj[k];
  for (const k of Object.keys(obj) as K[]) if (!(k in out)) out[k] = obj[k];
  return out;
}

const toOrder = (r: OrderRow): Order => ({
  id: r.id,
  orgId: r.org_id,
  number: r.number,
  title: r.title,
  details: r.details,
  amount: Number(r.amount),
  status: r.status,
  parties: r.parties,
  timestamps: ordered(r.timestamps, TIME_ORDER) as Order['timestamps'],
  proofs: ordered(r.proofs, STEP_ORDER),
});

export class PostgresOrdersRepository implements OrdersRepository {
  constructor(private readonly db: Pool) {}

  async findById(id: string) {
    const { rows } = await this.db.query<OrderRow>('SELECT * FROM orders WHERE id = $1', [id]);
    return rows[0] && toOrder(rows[0]);
  }

  async list() {
    const { rows } = await this.db.query<OrderRow>('SELECT * FROM orders ORDER BY seq');
    return rows.map(toOrder);
  }

  /** Atomic per-company counter: first order is #1001, same as the in-memory store. */
  async nextNumber(orgId: string) {
    const { rows } = await this.db.query<{ last: number }>(
      `INSERT INTO order_counters (org_id, last) VALUES ($1, 1001)
       ON CONFLICT (org_id) DO UPDATE SET last = order_counters.last + 1
       RETURNING last`,
      [orgId],
    );
    return rows[0].last;
  }

  async save(o: Order) {
    const { rows } = await this.db.query<OrderRow>(
      `INSERT INTO orders (id, org_id, number, title, details, amount, status, parties, timestamps, proofs)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title, details = EXCLUDED.details, amount = EXCLUDED.amount, status = EXCLUDED.status,
         parties = EXCLUDED.parties, timestamps = EXCLUDED.timestamps, proofs = EXCLUDED.proofs
       RETURNING *`,
      [
        o.id, o.orgId, o.number, o.title, o.details, o.amount, o.status,
        JSON.stringify(o.parties), JSON.stringify(o.timestamps), JSON.stringify(o.proofs),
      ],
    );
    return toOrder(rows[0]);
  }
}
