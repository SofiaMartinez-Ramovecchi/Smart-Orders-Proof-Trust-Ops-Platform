import type { Subscription } from '@/domain/types';
import { PLANS, ROI_DEFAULTS, roi, type Plan } from './pricing';

const DAY = 86_400_000;

export const planById = (id: string): Plan => PLANS.find((p) => p.id === id) ?? PLANS[0];

export type Usage = {
  plan: Plan;
  used: number;
  included: number;
  pct: number; // 0..∞
  projected: number; // orders by period end at the current pace
  projectedPct: number;
  daysLeft: number;
  overageUsd: number; // projected
  nextChargeUsd: number | null;
};

export function usage(sub: Subscription, now = Date.now()): Usage {
  const plan = planById(sub.planId);
  const start = new Date(sub.currentPeriodStart).getTime();
  const end = new Date(sub.currentPeriodEnd).getTime();
  const elapsed = Math.max(1, (now - start) / DAY);
  const total = Math.max(1, (end - start) / DAY);
  const projected = Math.round((sub.usage.orders / elapsed) * total);
  const overage = Math.max(0, projected - plan.includedOrders) * plan.overagePerOrderUsd;
  const base = sub.cycle === 'annual' ? plan.monthlyUsd * 10 : plan.monthlyUsd;
  const charges = sub.status === 'active' && !sub.cancelAtPeriodEnd;
  return {
    plan,
    used: sub.usage.orders,
    included: plan.includedOrders,
    pct: sub.usage.orders / plan.includedOrders,
    projected,
    projectedPct: projected / plan.includedOrders,
    daysLeft: Math.max(0, Math.ceil((end - now) / DAY)),
    overageUsd: overage,
    nextChargeUsd: charges ? base + overage : null,
  };
}

export type GainAssumptions = {
  followUpHoursPerWeek: number;
  hourlyCostUsd: number;
  disputeRate: number; // 0..1
  /** Pesos per dollar, to turn order amounts (ARS) into USD. ASSUMPTION. */
  arsPerUsd: number;
};

export const GAIN_DEFAULTS: GainAssumptions = {
  followUpHoursPerWeek: ROI_DEFAULTS.followUpHoursPerWeek,
  hourlyCostUsd: ROI_DEFAULTS.hourlyCostUsd,
  disputeRate: ROI_DEFAULTS.disputeRate,
  arsPerUsd: 1450,
};

export type MonthGain = { month: string; label: string; savingsUsd: number; paidUsd: number; netUsd: number };

/** Estimated savings per month from the company's real volume (ROI model, conservative effects). */
export function gains(history: Subscription['history'], a: GainAssumptions): MonthGain[] {
  return history.map((h) => {
    const savings =
      h.orders > 0
        ? roi({
            ...ROI_DEFAULTS,
            ordersPerMonth: h.orders,
            avgOrderUsd: a.arsPerUsd > 0 ? h.avgOrderAmount / a.arsPerUsd : 0,
            followUpHoursPerWeek: a.followUpHoursPerWeek,
            hourlyCostUsd: a.hourlyCostUsd,
            disputeRate: a.disputeRate,
          }).savings.total
        : 0;
    const [y, m] = h.month.split('-').map(Number);
    const label = new Date(y, m - 1, 1).toLocaleDateString('es-AR', { month: 'short', year: '2-digit' });
    return { month: h.month, label, savingsUsd: savings, paidUsd: h.paidUsd, netUsd: savings - h.paidUsd };
  });
}
