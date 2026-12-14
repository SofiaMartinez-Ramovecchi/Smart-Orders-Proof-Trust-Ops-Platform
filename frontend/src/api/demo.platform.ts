import type { BillingCycle, PlatformMonth, PlatformOrg, SubscriptionStatus } from '@/domain/types';
import { PLANS, ANNUAL_MONTHS_PAID } from '@/lib/pricing';

/**
 * Sample platform data for the owner view: fictional customer companies
 * with 12 months of history. SAMPLE DATA — not real customers.
 */

export const LAMPORTS_PER_TX = 5_000;
/** Rent-exempt minimum for one Order account (549 bytes), see docs/business/pricing-and-roi.md §3.1. */
export const RENT_LAMPORTS_PER_ORDER = 4_711_920;
/** Transactions per completed order: create + 4 transitions. */
export const TX_PER_ORDER = 5;
export const FIXED_COSTS_USD = 300;

type SeedOrg = {
  id: string;
  name: string;
  planId: string;
  cycle: BillingCycle;
  status: SubscriptionStatus;
  monthsAgo: number; // when they joined
  churnMonthsAgo?: number;
  base: number; // orders/month at join
  growth: number; // monthly growth
  users: number;
};

const SEED: SeedOrg[] = [
  { id: 'o-01', name: 'Distribuidora Norte', planId: 'profesional', cycle: 'annual', status: 'active', monthsAgo: 11, base: 900, growth: 0.06, users: 14 },
  { id: 'o-02', name: 'Mayorista El Puente', planId: 'empresa', cycle: 'annual', status: 'active', monthsAgo: 10, base: 3600, growth: 0.04, users: 48 },
  { id: 'o-03', name: 'Ferretería Industrial Sur', planId: 'pyme', cycle: 'monthly', status: 'active', monthsAgo: 9, base: 260, growth: 0.07, users: 6 },
  { id: 'o-04', name: 'Panificadora San Roque', planId: 'emprendedor', cycle: 'monthly', status: 'active', monthsAgo: 8, base: 110, growth: 0.03, users: 4 },
  { id: 'o-05', name: 'Logística Andina', planId: 'profesional', cycle: 'monthly', status: 'active', monthsAgo: 8, base: 1100, growth: 0.05, users: 19 },
  { id: 'o-06', name: 'Insumos Médicos Litoral', planId: 'pyme', cycle: 'annual', status: 'active', monthsAgo: 7, base: 300, growth: 0.05, users: 9 },
  { id: 'o-07', name: 'Librería Escolar Centro', planId: 'mini', cycle: 'monthly', status: 'canceled', monthsAgo: 7, churnMonthsAgo: 3, base: 30, growth: 0.0, users: 2 },
  { id: 'o-08', name: 'Bebidas del Valle', planId: 'pyme', cycle: 'monthly', status: 'past_due', monthsAgo: 6, base: 420, growth: 0.04, users: 8 },
  { id: 'o-09', name: 'Corralón Los Álamos', planId: 'emprendedor', cycle: 'annual', status: 'active', monthsAgo: 5, base: 120, growth: 0.04, users: 4 },
  { id: 'o-10', name: 'Textil Patagonia', planId: 'pyme', cycle: 'monthly', status: 'active', monthsAgo: 4, base: 210, growth: 0.1, users: 7 },
  { id: 'o-11', name: 'Velas Artesanales Luna', planId: 'uno', cycle: 'annual', status: 'active', monthsAgo: 6, base: 10, growth: 0.05, users: 1 },
  { id: 'o-12', name: 'Farmacias Unidas', planId: 'profesional', cycle: 'monthly', status: 'active', monthsAgo: 2, base: 1300, growth: 0.06, users: 22 },
  { id: 'o-13', name: 'Almacén Doña Rosa', planId: 'mini', cycle: 'monthly', status: 'active', monthsAgo: 5, base: 40, growth: 0.04, users: 2 },
  { id: 'o-14', name: 'Café de Especialidad Tostado', planId: 'uno', cycle: 'annual', status: 'trial', monthsAgo: 0, base: 12, growth: 0, users: 1 },
  { id: 'o-15', name: 'Electricidad Oeste', planId: 'mini', cycle: 'monthly', status: 'trial', monthsAgo: 0, base: 45, growth: 0, users: 2 },
];

const plan = (id: string) => PLANS.find((p) => p.id === id) ?? PLANS[0];

/** SAMPLE contract price for "Empresa a medida" (negotiated per customer). */
export const CUSTOM_CONTRACT_USD = 120;

/** Monthly-equivalent base price (annual billed = 10 months / 12). */
export function monthlyEquivalent(planId: string, cycle: BillingCycle) {
  const p = plan(planId);
  const list = p.custom ? CUSTOM_CONTRACT_USD : p.monthlyUsd;
  return cycle === 'annual' ? (list * ANNUAL_MONTHS_PAID) / 12 : list;
}

function ordersAt(o: SeedOrg, monthsAgo: number) {
  const age = o.monthsAgo - monthsAgo;
  if (age < 0) return 0;
  if (o.churnMonthsAgo !== undefined && monthsAgo < o.churnMonthsAgo) return 0;
  // Small deterministic wobble so the chart is not a perfect curve.
  const wobble = 1 + 0.06 * Math.sin((o.id.charCodeAt(3) + monthsAgo) * 1.7);
  return Math.round(o.base * Math.pow(1 + o.growth, age) * wobble);
}

function revenueAt(o: SeedOrg, monthsAgo: number) {
  const orders = ordersAt(o, monthsAgo);
  if (!orders) return 0;
  const isTrialNow = o.status === 'trial' && monthsAgo === 0;
  if (isTrialNow) return 0;
  const p = plan(o.planId);
  const overage = Math.max(0, orders - p.includedOrders) * p.overagePerOrderUsd;
  return monthlyEquivalent(o.planId, o.cycle) + overage;
}

const monthKey = (now: number, monthsAgo: number) => {
  const d = new Date(now);
  d.setDate(1);
  d.setMonth(d.getMonth() - monthsAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export type LiveOrg = PlatformOrg;

/** Builds platform stats from the seed plus live demo orgs (the ones people try). */
export function platformSeed(now: number, live: LiveOrg[]): { orgs: PlatformOrg[]; months: PlatformMonth[] } {
  const orgs: PlatformOrg[] = SEED.map((o) => {
    const p = plan(o.planId);
    const orders = ordersAt(o, 0);
    const created = new Date(now);
    created.setMonth(created.getMonth() - o.monthsAgo);
    if (o.monthsAgo === 0) created.setDate(created.getDate() - (o.id === 'o-13' ? 9 : 4));
    const paying = o.status === 'active' || o.status === 'past_due';
    return {
      id: o.id,
      name: o.name,
      planId: o.planId,
      cycle: o.cycle,
      status: o.status,
      createdAt: created.toISOString(),
      users: o.users,
      ordersThisMonth: o.status === 'canceled' ? 0 : orders,
      includedOrders: p.includedOrders,
      mrrUsd: paying ? monthlyEquivalent(o.planId, o.cycle) : 0,
      txThisMonth: (o.status === 'canceled' ? 0 : orders) * TX_PER_ORDER,
      openOrders: o.status === 'canceled' ? 0 : Math.round(orders * 0.18),
    };
  });

  const months: PlatformMonth[] = [];
  for (let m = 11; m >= 0; m--) {
    let revenue = 0;
    let orders = 0;
    let newOrgs = 0;
    let churned = 0;
    for (const o of SEED) {
      revenue += revenueAt(o, m);
      orders += ordersAt(o, m);
      if (o.monthsAgo === m) newOrgs++;
      if (o.churnMonthsAgo === m) churned++;
    }
    if (m === 0) {
      for (const l of live) {
        revenue += l.mrrUsd;
        orders += l.ordersThisMonth;
        if (Date.now() - new Date(l.createdAt).getTime() < 31 * 86_400_000) newOrgs++;
      }
    }
    months.push({ month: monthKey(now, m), revenueUsd: Math.round(revenue * 100) / 100, orders, transactions: orders * TX_PER_ORDER, newOrgs, churnedOrgs: churned });
  }
  return { orgs: [...live, ...orgs], months };
}
