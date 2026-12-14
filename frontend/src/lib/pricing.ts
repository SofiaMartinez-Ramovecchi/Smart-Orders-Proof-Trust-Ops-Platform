/**
 * Pricing & ROI model — the single source of truth used by the
 * "Planes y precios" page and documented in docs/business/pricing-and-roi.md.
 *
 * Every default below is an ASSUMPTION the prospect can edit in the
 * calculator. The output is an estimate, never a promise.
 */

export type PlanId = 'inicial' | 'profesional' | 'empresa';

export type Plan = {
  id: PlanId;
  name: string;
  monthlyUsd: number; // list price, monthly billing
  includedOrders: number; // per month; Infinity = negotiated
  users: number | 'ilimitados';
  overagePerOrderUsd: number;
  pitch: string;
  features: string[];
  highlighted?: boolean;
};

/** Annual billing: 2 months free. */
export const ANNUAL_MONTHS_PAID = 10;

export const PLANS: Plan[] = [
  {
    id: 'inicial',
    name: 'Inicial',
    monthlyUsd: 49,
    includedOrders: 150,
    users: 5,
    overagePerOrderUsd: 0.35,
    pitch: 'Para comercios que quieren dejar de discutir por pedidos.',
    features: [
      'Hasta 150 pedidos por mes',
      'Hasta 5 personas',
      'Seguimiento paso a paso con firma digital',
      'Comprobante verificable de cada paso',
      'Tablero con los números del mes',
    ],
  },
  {
    id: 'profesional',
    name: 'Profesional',
    monthlyUsd: 149,
    includedOrders: 1000,
    users: 25,
    overagePerOrderUsd: 0.2,
    pitch: 'Para equipos con Finanzas y Logística que necesitan ver qué se traba.',
    highlighted: true,
    features: [
      'Hasta 1.000 pedidos por mes',
      'Hasta 25 personas',
      'Todo lo del plan Inicial',
      'Tablero completo: tiempos por paso y cuellos de botella',
      'Alertas de pedidos demorados',
      'Exportación a planilla para auditoría',
      'Soporte prioritario',
    ],
  },
  {
    id: 'empresa',
    name: 'Empresa',
    monthlyUsd: 490,
    includedOrders: 5000,
    users: 'ilimitados',
    overagePerOrderUsd: 0.1,
    pitch: 'Para operaciones con varias empresas, sucursales o proveedores.',
    features: [
      'Desde 5.000 pedidos por mes (volumen a medida)',
      'Personas ilimitadas',
      'Varias organizaciones y sucursales',
      'Integración con tu ERP por API',
      'Ingreso corporativo (SSO)',
      'Acuerdo de nivel de servicio (SLA) y auditoría exportable',
      'Implementación acompañada',
    ],
  },
];

/** Cheapest plan for a monthly volume (overage included). */
export function recommendPlan(ordersPerMonth: number): { plan: Plan; monthlyUsd: number } {
  const options = PLANS.map((plan) => ({ plan, monthlyUsd: planCost(plan, ordersPerMonth) }));
  return options.reduce((best, o) => (o.monthlyUsd < best.monthlyUsd ? o : best));
}

export function planCost(plan: Plan, ordersPerMonth: number) {
  const extra = Math.max(0, ordersPerMonth - plan.includedOrders);
  return plan.monthlyUsd + extra * plan.overagePerOrderUsd;
}

export type RoiInput = {
  ordersPerMonth: number;
  avgOrderUsd: number;
  /** Hours per week the team spends chasing status ("¿ya salió?", calls, chats). */
  followUpHoursPerWeek: number;
  hourlyCostUsd: number;
  /** Share of orders that end in a claim or dispute (0..1). */
  disputeRate: number;
  hoursPerDispute: number;
  /** Share of a disputed order's value that ends up lost (0..1). */
  lossPerDisputeShare: number;
};

/** Conservative effect assumptions (editable in docs, fixed in the calculator). */
export const EFFECT = {
  followUpReduction: 0.6, // status is self-serve: fewer calls/messages
  disputeReduction: 0.5, // signed, timestamped steps settle most "he said / she said"
};

export const ROI_DEFAULTS: RoiInput = {
  ordersPerMonth: 300,
  avgOrderUsd: 250,
  followUpHoursPerWeek: 8,
  hourlyCostUsd: 8,
  disputeRate: 0.03,
  hoursPerDispute: 3,
  lossPerDisputeShare: 0.15,
};

export type RoiResult = {
  plan: Plan;
  costUsd: number;
  savings: { followUp: number; disputeTime: number; disputeLoss: number; total: number };
  netUsd: number;
  roi: number | null; // net / cost
  paybackDays: number | null;
};

const WEEKS_PER_MONTH = 52 / 12;

export function roi(i: RoiInput): RoiResult {
  const { plan, monthlyUsd } = recommendPlan(i.ordersPerMonth);
  const disputes = i.ordersPerMonth * i.disputeRate;
  const followUp = i.followUpHoursPerWeek * WEEKS_PER_MONTH * i.hourlyCostUsd * EFFECT.followUpReduction;
  const disputeTime = disputes * i.hoursPerDispute * i.hourlyCostUsd * EFFECT.disputeReduction;
  const disputeLoss = disputes * i.avgOrderUsd * i.lossPerDisputeShare * EFFECT.disputeReduction;
  const total = followUp + disputeTime + disputeLoss;
  const net = total - monthlyUsd;
  return {
    plan,
    costUsd: monthlyUsd,
    savings: { followUp, disputeTime, disputeLoss, total },
    netUsd: net,
    roi: monthlyUsd > 0 ? net / monthlyUsd : null,
    paybackDays: total > 0 ? (monthlyUsd / total) * 30 : null,
  };
}

/** SOL price used to show network costs in USD. ASSUMPTION — editable in the owner view. */
export const SOL_PRICE_USD = 150;
