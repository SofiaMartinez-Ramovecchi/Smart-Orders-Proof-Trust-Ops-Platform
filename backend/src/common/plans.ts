import type { Role } from './roles';

/**
 * Plan rules the server enforces (prices live in the frontend catalog and in
 * docs/business/plans-low-cost.md). Customers are always free and unlimited.
 */
export type PlanRules = {
  id: string;
  name: string;
  /** Internal people (anyone with a role other than customer). */
  seats: number | null;
  /** Roles the company can invite people for, besides customers. */
  staffRoles: Role[];
  /** 'clave': only payment and receipt are sealed on-chain. */
  sealing: 'clave' | 'completo';
};

const ALL: Role[] = ['finance', 'logistics', 'manager', 'admin', 'legal'];

export const PLANS: Record<string, PlanRules> = {
  uno: { id: 'uno', name: 'Uno', seats: 1, staffRoles: [], sealing: 'clave' },
  mini: { id: 'mini', name: 'Mini', seats: 2, staffRoles: ['logistics'], sealing: 'clave' },
  emprendedor: { id: 'emprendedor', name: 'Emprendedor', seats: 4, staffRoles: ['finance', 'logistics'], sealing: 'completo' },
  pyme: { id: 'pyme', name: 'Pyme', seats: 10, staffRoles: ALL, sealing: 'completo' },
  profesional: { id: 'profesional', name: 'Profesional', seats: 25, staffRoles: ALL, sealing: 'completo' },
  empresa: { id: 'empresa', name: 'Empresa', seats: null, staffRoles: ALL, sealing: 'completo' },
};

/** Self-serve plans a company can pick when registering. */
export const PLAN_IDS = ['uno', 'mini', 'emprendedor', 'pyme', 'profesional'];
export const DEFAULT_PLAN = 'pyme';

export const planRules = (id: string | undefined): PlanRules => PLANS[id ?? ''] ?? PLANS.profesional;

/** Steps sealed in 'clave' plans. */
export const KEY_STEPS = ['Paid', 'Received'];

export const isStaff = (roles: Role[]) => roles.some((r) => r !== 'customer');

/** In plans without Finance/Logistics people, the owner does everything. */
export const founderRoles = (p: PlanRules): Role[] =>
  p.staffRoles.includes('finance') ? ['admin', 'manager', 'customer'] : ['admin', 'manager', 'customer', 'finance', 'logistics'];

const LABEL: Partial<Record<Role, string>> = {
  finance: 'Finanzas',
  logistics: 'Logística',
  manager: 'Gerencia',
  admin: 'Administración',
  legal: 'Consultoría legal',
};
export const roleLabel = (r: Role) => LABEL[r] ?? r;

/** First self-serve plan that includes every given role. */
export const upgradeFor = (roles: Role[]) =>
  PLAN_IDS.map((id) => PLANS[id]).find((p) => roles.every((r) => r === 'customer' || p.staffRoles.includes(r)));
