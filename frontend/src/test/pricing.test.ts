import { describe, expect, it } from 'vitest';
import { PLANS, planCost, recommendPlan, roi, ROI_DEFAULTS } from '@/lib/pricing';

describe('pricing', () => {
  it('charges overage only above the included volume', () => {
    const inicial = PLANS[0];
    expect(planCost(inicial, 100)).toBe(49);
    expect(planCost(inicial, 250)).toBeCloseTo(49 + 100 * 0.35);
  });

  it('recommends the cheapest plan for the volume', () => {
    expect(recommendPlan(100).plan.id).toBe('inicial');
    expect(recommendPlan(800).plan.id).toBe('profesional');
    expect(recommendPlan(8000).plan.id).toBe('empresa');
  });

  it('keeps plan boundaries monotonic: more volume never costs less', () => {
    let last = 0;
    for (let n = 0; n <= 10000; n += 50) {
      const c = recommendPlan(n).monthlyUsd;
      expect(c).toBeGreaterThanOrEqual(last);
      last = c;
    }
  });

  it('computes ROI and payback from the documented default scenario', () => {
    const r = roi(ROI_DEFAULTS);
    expect(r.plan.id).toBe('inicial');
    expect(r.costUsd).toBeCloseTo(101.5);
    expect(r.savings.followUp).toBeCloseTo(8 * (52 / 12) * 8 * 0.6);
    expect(r.savings.disputeTime).toBeCloseTo(9 * 3 * 8 * 0.5);
    expect(r.savings.disputeLoss).toBeCloseTo(9 * 250 * 0.15 * 0.5);
    expect(r.netUsd).toBeCloseTo(r.savings.total - r.costUsd);
    expect(r.paybackDays!).toBeLessThan(10);
  });

  it('reports negative net honestly when the volume is tiny', () => {
    const r = roi({ ...ROI_DEFAULTS, ordersPerMonth: 10, followUpHoursPerWeek: 0 });
    expect(r.netUsd).toBeLessThan(0);
  });
});
