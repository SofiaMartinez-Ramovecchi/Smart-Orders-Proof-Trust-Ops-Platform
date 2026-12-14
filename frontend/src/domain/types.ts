/**
 * Frontend view models.
 *
 * Per ADR-001 (backend refactor) the frontend knows STATES, never RULES.
 * Which actions a user may take on an order arrives as HATEOAS `_links`
 * from the Gateway; the UI only renders them.
 */

export type OrderStatus =
  | 'Created'
  | 'Paid'
  | 'Shipping'
  | 'Delivered'
  | 'Received'
  | 'Canceled';

export const WORKFLOW: OrderStatus[] = ['Created', 'Paid', 'Shipping', 'Delivered', 'Received'];

export type Role = 'customer' | 'finance' | 'logistics' | 'manager';

export type Link = {
  href: string;
  method: 'GET' | 'POST';
  title?: string;
};

export type Links = Record<string, Link>;

export type Party = {
  wallet: string;
  name: string;
};

export type OrderTimestamps = {
  createdAt: string;
  paidAt?: string;
  shippedAt?: string;
  deliveredAt?: string;
  receivedAt?: string;
};

export type Order = {
  id: string;
  number: number;
  title: string;
  details: string;
  amount: number;
  status: OrderStatus;
  parties: {
    customer: Party;
    finance: Party;
    logistics: Party;
  };
  timestamps: OrderTimestamps;
  /** On-chain proof reference for each recorded step (signature / tx id). */
  proofs: Partial<Record<OrderStatus, string>>;
  _links: Links;
};

export type Identity = {
  id: string; // wallet public key
  type: 'wallet';
  name: string;
  roles: Role[];
  _links: Links;
};

export type Session = {
  token: string;
  expiresAt?: string;
  identity: Identity;
};

export type Challenge = {
  challenge: string;
  expiresAt: string;
  _links: Links;
};

export type NewOrderInput = {
  title: string;
  details: string;
  amount: number;
};

export type Directory = {
  finance: Party[];
  logistics: Party[];
};
