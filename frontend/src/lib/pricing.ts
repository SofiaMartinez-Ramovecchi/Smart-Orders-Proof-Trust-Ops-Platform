/**
 * Pricing & ROI model — the single source of truth used by the
 * "Planes y precios" page and documented in docs/business/pricing-and-roi.md.
 *
 * Every default below is an ASSUMPTION the prospect can edit in the
 * calculator. The output is an estimate, never a promise.
 */

export type PlanId = 'uno' | 'mini' | 'emprendedor' | 'pyme' | 'profesional' | 'empresa';

/** Internal roles a company can invite people for (customers are always free and unlimited). */
export type StaffRole = 'finance' | 'logistics' | 'manager' | 'admin' | 'legal';

export type Plan = {
  id: PlanId;
  name: string;
  monthlyUsd: number; // list price, monthly billing (0 for custom plans)
  includedOrders: number; // per month
  /** Internal people (customers, suppliers and drivers are free and do not count). */
  users: number | 'ilimitados';
  overagePerOrderUsd: number;
  /** Small plans stop being offered above this volume (double the included orders). */
  maxOrders?: number;
  /** 'clave': only "cobro confirmado" and "recibido conforme" are sealed; 'completo': every step. */
  sealing: 'clave' | 'completo';
  /** Roles the company can invite people for, besides customers. */
  staffRoles: StaffRole[];
  /** Too small for monthly card fees: billed yearly (or monthly in pesos, not in the demo). */
  annualOnly?: boolean;
  /** Price negotiated with sales; never self-serve. */
  custom?: boolean;
  pitch: string;
  features: string[];
  highlighted?: boolean;
};

/** Annual billing: 2 months free. */
export const ANNUAL_MONTHS_PAID = 10;

/** Steps sealed in the "clave" plans: the two that settle a dispute. */
export const KEY_STEPS = ['Paid', 'Received'] as const;

/** Prices approved in docs/business/plans-low-cost.md (Dec 2026). */
export const PLANS: Plan[] = [
  {
    id: 'uno',
    name: 'Uno',
    monthlyUsd: 1,
    includedOrders: 15,
    users: 1,
    overagePerOrderUsd: 0.05,
    maxOrders: 30,
    sealing: 'clave',
    staffRoles: [],
    annualOnly: true,
    pitch: 'Para quien vende solo o sola y quiere un comprobante de cada venta.',
    features: [
      'Hasta 15 pedidos por mes',
      '1 persona: vos hacés todo',
      'Tus clientes entran gratis',
      'Comprobante imborrable del cobro y de la entrega',
      'Se paga una vez por año',
    ],
  },
  {
    id: 'mini',
    name: 'Mini',
    monthlyUsd: 3,
    includedOrders: 50,
    users: 2,
    overagePerOrderUsd: 0.04,
    maxOrders: 100,
    sealing: 'clave',
    staffRoles: ['logistics'],
    pitch: 'Para el comercio de barrio con alguien que ayuda con los envíos.',
    features: [
      'Hasta 50 pedidos por mes',
      '2 personas: vos y quien entrega',
      'Tus clientes entran gratis',
      'Comprobante imborrable del cobro y de la entrega',
    ],
  },
  {
    id: 'emprendedor',
    name: 'Emprendedor',
    monthlyUsd: 9,
    includedOrders: 150,
    users: 4,
    overagePerOrderUsd: 0.03,
    sealing: 'completo',
    staffRoles: ['finance', 'logistics'],
    pitch: 'Para talleres y distribuidoras chicas con Finanzas y Logística.',
    features: [
      'Hasta 150 pedidos por mes',
      'Hasta 4 personas',
      'Cada paso queda sellado',
      'Personas de Finanzas y Logística',
      'Tablero simple del mes',
    ],
  },
  {
    id: 'pyme',
    name: 'Pyme',
    monthlyUsd: 19,
    includedOrders: 500,
    users: 10,
    overagePerOrderUsd: 0.02,
    sealing: 'completo',
    staffRoles: ['finance', 'logistics', 'manager', 'admin', 'legal'],
    highlighted: true,
    pitch: 'Para pymes que quieren ver qué se traba y tener respaldo legal.',
    features: [
      'Hasta 500 pedidos por mes',
      'Hasta 10 personas',
      'Todo lo del plan Emprendedor',
      'Gerencia con tablero completo',
      'Consultoría legal con historial imborrable',
      'Planillas para auditoría',
    ],
  },
  {
    id: 'profesional',
    name: 'Profesional',
    monthlyUsd: 40,
    includedOrders: 1500,
    users: 25,
    overagePerOrderUsd: 0.015,
    sealing: 'completo',
    staffRoles: ['finance', 'logistics', 'manager', 'admin', 'legal'],
    pitch: 'Para la pyme grande con mucho movimiento.',
    features: [
      'Hasta 1.500 pedidos por mes',
      'Hasta 25 personas',
      'Todo lo del plan Pyme',
      'Evidencia legal descargable de cada pedido',
      'Alertas de pedidos demorados',
      'Soporte prioritario',
    ],
  },
  {
    id: 'empresa',
    name: 'Empresa',
    monthlyUsd: 0,
    includedOrders: 5000,
    users: 'ilimitados',
    overagePerOrderUsd: 0.01,
    sealing: 'completo',
    staffRoles: ['finance', 'logistics', 'manager', 'admin', 'legal'],
    custom: true,
    pitch: 'Para más de 1.500 pedidos, varias sucursales o integración con tu sistema.',
    features: [
      'Volumen a medida',
      'Personas ilimitadas',
      'Varias sucursales',
      'Integración por API e ingreso corporativo',
      'Acuerdo de nivel de servicio (SLA)',
    ],
  },
];

/** Self-serve plans (what checkout and the calculator can offer). */
export const SELF_SERVE = PLANS.filter((p) => !p.custom);

/** Cheapest plan for a monthly volume (overage included). */
export function recommendPlan(ordersPerMonth: number): { plan: Plan; monthlyUsd: number } {
  const options = SELF_SERVE.filter((p) => !p.maxOrders || ordersPerMonth <= p.maxOrders).map((plan) => ({ plan, monthlyUsd: planCost(plan, ordersPerMonth) }));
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
export const SOL_PRICE_USD = 57;
