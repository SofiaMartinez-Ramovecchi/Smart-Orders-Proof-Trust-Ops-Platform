export type Role = 'customer' | 'finance' | 'logistics' | 'manager' | 'admin' | 'legal' | 'owner';

/** Roles a company admin may grant. `owner` is platform-only. */
export const ASSIGNABLE_ROLES: Role[] = ['customer', 'finance', 'logistics', 'manager', 'admin', 'legal'];

export const isAssignableRole = (r: unknown): r is Role => typeof r === 'string' && (ASSIGNABLE_ROLES as string[]).includes(r);
