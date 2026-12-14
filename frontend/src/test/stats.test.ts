import { describe, expect, it } from 'vitest';
import type { Order } from '@/domain/types';
import { kpis, needsAttention, stageDurations, buckets, delta, toCsv, inPeriod, SLA_DAYS } from '@/lib/stats';

const H = 3_600_000;
const NOW = new Date('2026-12-14T12:00:00Z').getTime();
const iso = (hoursAgo: number) => new Date(NOW - hoursAgo * H).toISOString();
const party = { wallet: 'W', name: 'Cliente' };

function order(p: Partial<Order> & Pick<Order, 'status' | 'timestamps'>): Order {
  return {
    id: Math.random().toString(36),
    number: 1,
    title: 'Sillas',
    details: '',
    amount: 1000,
    parties: { customer: party, finance: party, logistics: party },
    proofs: {},
    _links: {},
    ...p,
  };
}

const done = order({
  status: 'Received',
  amount: 3000,
  timestamps: { createdAt: iso(100), paidAt: iso(90), shippedAt: iso(80), deliveredAt: iso(50), receivedAt: iso(40) },
});
const slow = order({
  status: 'Received',
  timestamps: { createdAt: iso(400), paidAt: iso(300), shippedAt: iso(250), deliveredAt: iso(240), receivedAt: iso(200) },
});
const stuck = order({ status: 'Created', timestamps: { createdAt: iso(24 * 5) } });
const fresh = order({ status: 'Paid', timestamps: { createdAt: iso(10), paidAt: iso(5) } });

describe('stats', () => {
  it('computes KPIs, cycle time and on-time rate', () => {
    const k = kpis([done, slow, stuck, fresh]);
    expect(k.orders).toBe(4);
    expect(k.amount).toBe(6000);
    expect(k.completed).toBe(2);
    expect(k.open).toBe(2);
    expect(k.avgCycleHours).toBe((60 + 200) / 2);
    // 60h ≤ SLA, 200h > SLA (6 days = 144h)
    expect(SLA_DAYS).toBe(6);
    expect(k.onTimeRate).toBe(0.5);
  });

  it('averages each stage only over orders that went through it', () => {
    const [pay, ship, deliver, confirm] = stageDurations([done, slow, fresh]);
    expect(pay.avgHours).toBe((10 + 100 + 5) / 3);
    expect(ship.samples).toBe(2);
    expect(deliver.avgHours).toBe((30 + 10) / 2);
    expect(confirm.avgHours).toBe((10 + 40) / 2);
  });

  it('flags open orders stuck for more than 3 days, worst first, with who must act', () => {
    const items = needsAttention([done, stuck, fresh], NOW);
    expect(items).toHaveLength(1);
    expect(items[0].order).toBe(stuck);
    expect(items[0].responsible).toBe('Finanzas');
    expect(Math.round(items[0].waitingHours)).toBe(120);
  });

  it('filters by period and compares against the previous one', () => {
    expect(inPeriod([done, slow, fresh], 7, NOW)).toHaveLength(2);
    expect(inPeriod([done, slow, fresh], 10, NOW, 10)).toEqual([slow]); // 10–20 days ago
    expect(delta(15, 10)).toBeCloseTo(0.5);
    expect(delta(5, 0)).toBeNull();
  });

  it('uses rolling buckets that end now and never lose an order', () => {
    const weeks = buckets([done, fresh, stuck], 28, NOW);
    expect(weeks).toHaveLength(4);
    expect(weeks.reduce((a, w) => a + w.orders, 0)).toBe(3);
    // `done` finished 40h ago in 60h → on time, in the latest bucket
    expect(weeks[3]).toMatchObject({ completed: 1, onTime: 1, onTimeRate: 1 });
    expect(buckets([fresh], 7, NOW)).toHaveLength(7);
  });

  it('exports a CSV with a header and one row per order', () => {
    const lines = toCsv([done, fresh]).trim().split('\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain('"Número"');
  });
});
