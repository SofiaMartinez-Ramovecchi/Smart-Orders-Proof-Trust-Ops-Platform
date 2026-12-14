import type { Order, OrderStatus } from '@/domain/types';
import { RESPONSIBLE } from '@/domain/copy';

/**
 * Read-only analytics over the orders the Gateway returned.
 * Pure functions: easy to test, and easy to move behind an
 * `/analytics` endpoint (or an indexer) once the backend grows one.
 */

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** A complete order (created → received) within this many days counts as "on time". */
export const SLA_DAYS = 6;
/** An open order waiting this long in the same step needs attention. */
export const ATTENTION_DAYS = 3;

export type StageKey = 'pay' | 'ship' | 'deliver' | 'confirm';

export const STAGES: Array<{
  key: StageKey;
  label: string;
  who: string;
  from: keyof Order['timestamps'];
  to: keyof Order['timestamps'];
}> = [
  { key: 'pay', label: 'Cobrar', who: 'Finanzas', from: 'createdAt', to: 'paidAt' },
  { key: 'ship', label: 'Despachar', who: 'Logística', from: 'paidAt', to: 'shippedAt' },
  { key: 'deliver', label: 'Entregar', who: 'Logística', from: 'shippedAt', to: 'deliveredAt' },
  { key: 'confirm', label: 'Confirmar recepción', who: 'Cliente', from: 'deliveredAt', to: 'receivedAt' },
];

const ts = (iso?: string) => (iso ? new Date(iso).getTime() : NaN);

export function inPeriod(orders: Order[], days: number, now = Date.now(), offsetDays = 0) {
  const end = now - offsetDays * DAY;
  const start = end - days * DAY;
  return orders.filter((o) => {
    const t = ts(o.timestamps.createdAt);
    return t > start && t <= end;
  });
}

export function cycleHours(o: Order) {
  const h = (ts(o.timestamps.receivedAt) - ts(o.timestamps.createdAt)) / HOUR;
  return Number.isFinite(h) ? h : null;
}

/** When the order entered its current step. */
export function enteredCurrentStepAt(o: Order) {
  const t = o.timestamps;
  return t.receivedAt ?? t.deliveredAt ?? t.shippedAt ?? t.paidAt ?? t.createdAt;
}

export type Kpis = {
  orders: number;
  amount: number;
  completed: number;
  open: number;
  avgCycleHours: number | null;
  onTimeRate: number | null; // 0..1
};

export function kpis(orders: Order[]): Kpis {
  const done = orders.filter((o) => o.status === 'Received');
  const cycles = done.map(cycleHours).filter((h): h is number => h !== null);
  const avg = cycles.length ? cycles.reduce((a, b) => a + b, 0) / cycles.length : null;
  const onTime = cycles.length ? cycles.filter((h) => h <= SLA_DAYS * 24).length / cycles.length : null;
  return {
    orders: orders.length,
    amount: orders.reduce((a, o) => a + o.amount, 0),
    completed: done.length,
    open: orders.filter((o) => o.status !== 'Received' && o.status !== 'Canceled').length,
    avgCycleHours: avg,
    onTimeRate: onTime,
  };
}

/** Relative change, or null when there is no base to compare against. */
export function delta(current: number, previous: number) {
  if (!previous) return null;
  return (current - previous) / previous;
}

export type Bucket = {
  key: string;
  label: string;
  orders: number;
  amount: number;
  /** Orders that finished (received) inside this bucket. */
  completed: number;
  /** Of those, finished within SLA_DAYS. */
  onTime: number;
  onTimeRate: number | null;
};

const dayFmt = new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric' });
const dmFmt = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short' });

/**
 * Rolling buckets that END NOW, so the latest bar is never a half-empty
 * calendar week: daily for a 7-day view, 7-day windows otherwise.
 */
export function buckets(orders: Order[], days: number, now = Date.now()): Bucket[] {
  const size = days <= 7 ? 1 : 7;
  const n = Math.max(1, Math.round(days / size));
  const out: Bucket[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const end = now - i * size * DAY;
    const start = end - size * DAY;
    const label =
      size === 1
        ? dayFmt.format(new Date(end - 1))
        : `${dmFmt.format(new Date(start + 1))} – ${dmFmt.format(new Date(end - 1))}`;
    const created = orders.filter((o) => {
      const t = ts(o.timestamps.createdAt);
      return t > start && t <= end;
    });
    const done = orders.filter((o) => {
      const t = ts(o.timestamps.receivedAt);
      return t > start && t <= end;
    });
    const onTime = done.filter((o) => (cycleHours(o) ?? Infinity) <= SLA_DAYS * 24).length;
    out.push({
      key: new Date(end).toISOString(),
      label,
      orders: created.length,
      amount: created.reduce((a, o) => a + o.amount, 0),
      completed: done.length,
      onTime,
      onTimeRate: done.length ? onTime / done.length : null,
    });
  }
  return out;
}

export function byStatus(orders: Order[], statuses: OrderStatus[]) {
  return statuses.map((status) => ({ status, count: orders.filter((o) => o.status === status).length }));
}

export type StageDuration = { key: StageKey; label: string; who: string; avgHours: number | null; samples: number };

export function stageDurations(orders: Order[]): StageDuration[] {
  return STAGES.map((s) => {
    const hours = orders
      .map((o) => (ts(o.timestamps[s.to]) - ts(o.timestamps[s.from])) / HOUR)
      .filter((h) => Number.isFinite(h));
    return {
      key: s.key,
      label: s.label,
      who: s.who,
      avgHours: hours.length ? hours.reduce((a, b) => a + b, 0) / hours.length : null,
      samples: hours.length,
    };
  });
}

export type AttentionItem = { order: Order; waitingHours: number; responsible: string };

const WHO: Record<string, string> = { finance: 'Finanzas', logistics: 'Logística', customer: 'Cliente' };

/** Open orders stuck in the same step for longer than ATTENTION_DAYS. */
export function needsAttention(orders: Order[], now = Date.now()): AttentionItem[] {
  return orders
    .filter((o) => o.status !== 'Received' && o.status !== 'Canceled')
    .map((o) => {
      const role = RESPONSIBLE[o.status];
      return {
        order: o,
        waitingHours: (now - ts(enteredCurrentStepAt(o))) / HOUR,
        responsible: role ? WHO[role] : '—',
      };
    })
    .filter((x) => x.waitingHours >= ATTENTION_DAYS * 24)
    .sort((a, b) => b.waitingHours - a.waitingHours);
}

export function topCustomers(orders: Order[], n = 5) {
  const m = new Map<string, { name: string; amount: number; orders: number }>();
  for (const o of orders) {
    const c = m.get(o.parties.customer.wallet) ?? { name: o.parties.customer.name, amount: 0, orders: 0 };
    c.amount += o.amount;
    c.orders += 1;
    m.set(o.parties.customer.wallet, c);
  }
  return [...m.values()].sort((a, b) => b.amount - a.amount).slice(0, n);
}

/** CSV export for audits / spreadsheets. Values are quoted; `;` separator suits es-AR Excel. */
export function toCsv(orders: Order[]) {
  const head = ['Número', 'Pedido', 'Cliente', 'Monto', 'Estado', 'Creado', 'Pagado', 'Despachado', 'Entregado', 'Recibido', 'Comprobante'];
  const q = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = orders.map((o) =>
    [
      o.number,
      o.title,
      o.parties.customer.name,
      o.amount,
      o.status,
      o.timestamps.createdAt,
      o.timestamps.paidAt,
      o.timestamps.shippedAt,
      o.timestamps.deliveredAt,
      o.timestamps.receivedAt,
      o.proofs[o.status],
    ]
      .map(q)
      .join(';'),
  );
  return '﻿' + [head.map(q).join(';'), ...rows].join('\n');
}
