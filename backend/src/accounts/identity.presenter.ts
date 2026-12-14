import type { Organization, User } from '@/accounts/domain';

type Link = { href: string; method: 'GET' | 'POST' | 'PATCH' | 'DELETE'; title?: string };

/** Public identity + the HATEOAS links that drive the frontend's navigation. */
export function presentIdentity(user: User, org?: Organization) {
  const has = (...r: string[]) => user.roles.some((x) => r.includes(x));
  const _links: Record<string, Link> = {
    self: { href: '/identity/me', method: 'GET' },
    profile: { href: '/identity/me', method: 'PATCH' },
    logout: { href: '/auth/logout', method: 'POST' },
  };
  if (user.type === 'account') _links['change-password'] = { href: '/identity/me/password', method: 'POST' };
  if (has('customer', 'finance', 'logistics', 'manager', 'legal')) _links.orders = { href: '/orders', method: 'GET' };
  // Read-only legal review of the tamper-proof history (no actions are ever offered to this role).
  if (has('legal', 'manager')) _links.audit = { href: '/orders', method: 'GET', title: 'Historial' };
  if (has('customer') && user.orgId) _links['create-order'] = { href: '/orders', method: 'POST', title: 'Hacer un pedido' };
  if (has('manager')) _links.analytics = { href: '/analytics/orders', method: 'GET', title: 'Tablero' };
  if (has('admin')) {
    _links.billing = { href: '/billing/subscription', method: 'GET', title: 'Mi plan' };
    _links.team = { href: '/org/members', method: 'GET', title: 'Equipo' };
  }
  if (has('owner')) _links.platform = { href: '/admin/platform/stats', method: 'GET', title: 'Plataforma' };

  return {
    identity: {
      id: user.id,
      type: user.type,
      name: user.name,
      email: user.email,
      organization: org ? { id: org.id, name: org.name } : undefined,
      roles: user.roles,
    },
    _links,
  };
}

export function presentMember(user: User) {
  return { id: user.id, name: user.name, email: user.email ?? '', roles: user.roles, status: user.status };
}
