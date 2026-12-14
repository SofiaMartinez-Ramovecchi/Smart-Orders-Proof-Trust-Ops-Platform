import type { Actor, Order, OrderStatus, OrderTimestamps } from './order.types';

/**
 * The order state machine — the same rules the Solana program enforces
 * (blockchain/.../lib.rs): state precondition + the right party signs.
 */
export const ACTIONS = {
  'mark-paid': { from: 'Created', to: 'Paid', party: 'finance', stamp: 'paidAt', title: 'Marcar como pagado' },
  'mark-shipping': { from: 'Paid', to: 'Shipping', party: 'logistics', stamp: 'shippedAt', title: 'Marcar en camino' },
  'mark-delivered': { from: 'Shipping', to: 'Delivered', party: 'logistics', stamp: 'deliveredAt', title: 'Marcar entregado' },
  'mark-received': { from: 'Delivered', to: 'Received', party: 'customer', stamp: 'receivedAt', title: 'Confirmar recepción' },
} as const satisfies Record<
  string,
  { from: OrderStatus; to: OrderStatus; party: 'customer' | 'finance' | 'logistics'; stamp: keyof OrderTimestamps; title: string }
>;

export type ActionRel = keyof typeof ACTIONS;

export class InvalidStateError extends Error {
  constructor() {
    super('El estado actual del pedido no permite este paso.');
  }
}

export class NotPartyError extends Error {
  constructor() {
    super('Este paso lo tiene que hacer otra persona.');
  }
}

export class UnknownActionError extends Error {
  constructor() {
    super('Acción desconocida.');
  }
}

export const isActionRel = (rel: string): rel is ActionRel => Object.prototype.hasOwnProperty.call(ACTIONS, rel);

const PARTY_ROLE = { customer: 'customer', finance: 'finance', logistics: 'logistics' } as const;

export function isParty(order: Order, actor: Actor, party: 'customer' | 'finance' | 'logistics') {
  return order.parties[party].wallet === actor.id && actor.roles.includes(PARTY_ROLE[party]);
}

/** Actions this actor may take now (rendered as HATEOAS links). */
export function allowedActions(order: Order, actor: Actor): ActionRel[] {
  return (Object.keys(ACTIONS) as ActionRel[]).filter((rel) => {
    const a = ACTIONS[rel];
    return order.status === a.from && isParty(order, actor, a.party);
  });
}

/** Pure transition: returns the new order or throws. */
export function applyAction(order: Order, rel: string, actor: Actor, now = new Date()): Order {
  if (!isActionRel(rel)) throw new UnknownActionError();
  const a = ACTIONS[rel];
  if (!isParty(order, actor, a.party)) throw new NotPartyError();
  if (order.status !== a.from) throw new InvalidStateError();
  return {
    ...order,
    status: a.to,
    timestamps: { ...order.timestamps, [a.stamp]: now.toISOString() },
  };
}

/** Who may see an order. */
export function canSee(order: Order, actor: Actor) {
  if ((actor.roles.includes('manager') || actor.roles.includes('legal')) && actor.orgId === order.orgId) return true;
  return (
    isParty(order, actor, 'customer') || isParty(order, actor, 'finance') || isParty(order, actor, 'logistics')
  );
}
