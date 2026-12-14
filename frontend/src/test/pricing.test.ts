import { describe, expect, it } from 'vitest';
import { PLANS, SELF_SERVE, planCost, recommendPlan, roi, ROI_DEFAULTS } from '@/lib/pricing';

const plan = (id: string) => PLANS.find((p) => p.id === id)!;

describe('pricing (docs/business/plans-low-cost.md)', () => {
  it('offers the approved ladder from USD 1 to USD 40 plus a custom plan', () => {
    expect(SELF_SERVE.map((p) => [p.id, p.monthlyUsd])).toEqual([
      ['uno', 1],
      ['mini', 3],
      ['emprendedor', 9],
      ['pyme', 19],
      ['profesional', 40],
    ]);
    expect(plan('empresa').custom).toBe(true);
    expect(plan('uno').annualOnly).toBe(true);
  });

  it('seals only payment and receipt in the two smallest plans', () => {
    expect(plan('uno').sealing).toBe('clave');
    expect(plan('mini').sealing).toBe('clave');
    expect(SELF_SERVE.filter((p) => p.sealing === 'completo').map((p) => p.id)).toEqual(['emprendedor', 'pyme', 'profesional']);
  });

  it('charges overage only above the included volume', () => {
    expect(planCost(plan('mini'), 40)).toBe(3);
    expect(planCost(plan('mini'), 60)).toBeCloseTo(3 + 10 * 0.04);
  });

  it('recommends the cheapest self-serve plan for the volume', () => {
    expect(recommendPlan(10).plan.id).toBe('uno');
    expect(recommendPlan(40).plan.id).toBe('mini');
    expect(recommendPlan(101).plan.id).toBe('emprendedor'); // Mini tops out at 100
    expect(recommendPlan(150).plan.id).toBe('emprendedor');
    expect(recommendPlan(500).plan.id).toBe('pyme');
    expect(recommendPlan(1800).plan.id).toBe('profesional'); // Pyme + extras costs more from here
    expect(recommendPlan(8000).plan.custom).toBeFalsy();
  });

  it('keeps plan boundaries monotonic: more volume never costs less', () => {
    let last = 0;
    for (let n = 0; n <= 10000; n += 10) {
      const c = recommendPlan(n).monthlyUsd;
      expect(c).toBeGreaterThanOrEqual(last);
      last = c;
    }
  });

  it('computes ROI and payback from the documented default scenario', () => {
    const r = roi(ROI_DEFAULTS);
    expect(r.plan.id).toBe('emprendedor');
    expect(r.costUsd).toBeCloseTo(9 + 150 * 0.03);
    expect(r.savings.followUp).toBeCloseTo(8 * (52 / 12) * 8 * 0.6);
    expect(r.savings.disputeTime).toBeCloseTo(9 * 3 * 8 * 0.5);
    expect(r.savings.disputeLoss).toBeCloseTo(9 * 250 * 0.15 * 0.5);
    expect(r.netUsd).toBeCloseTo(r.savings.total - r.costUsd);
    expect(r.paybackDays!).toBeLessThan(2);
  });

  it('reports negative net honestly when there is nothing to save', () => {
    const r = roi({ ...ROI_DEFAULTS, ordersPerMonth: 0, followUpHoursPerWeek: 0 });
    expect(r.netUsd).toBeLessThan(0);
  });
});
