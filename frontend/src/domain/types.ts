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

/**
 * customer / finance / logistics act on orders; manager reads analytics;
 * admin manages the company's plan, billing and team; owner runs the platform.
 */
export type Role = 'customer' | 'finance' | 'logistics' | 'manager' | 'admin' | 'legal' | 'owner';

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
  id: string; // account or signing identity, never shown to people
  type: 'wallet' | 'account';
  name: string;
  email?: string;
  organization?: { id: string; name: string };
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

/* ---------------- Accounts & billing ---------------- */

export type RegisterInput = {
  name: string;
  company: string;
  email: string;
  password: string;
  plan?: string;
};

export type BillingCycle = 'monthly' | 'annual';
export type SubscriptionStatus = 'trial' | 'active' | 'past_due' | 'canceled';

export type Subscription = {
  organization: { id: string; name: string };
  planId: string;
  cycle: BillingCycle;
  status: SubscriptionStatus;
  trialEndsAt?: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  paymentMethod?: { brand: string; last4: string; provider: string; test: boolean };
  usage: { orders: number; users: number };
  /** Network cost of this period, already included in the plan (USD). */
  networkCostUsd: number;
  /** Monthly history for the gains chart (oldest first). */
  history: Array<{ month: string; orders: number; avgOrderAmount: number; paidUsd: number }>;
  billing?: BillingDetails;
  _links: Links;
};

export type BillingDetails = {
  legalName: string;
  taxId?: string;
  taxCondition: string;
  email: string;
};

export type Invoice = {
  id: string;
  number: string;
  date: string;
  description: string;
  amountUsd: number;
  status: 'paid' | 'pending' | 'failed';
  billing?: BillingDetails;
  organization: string;
};

export type CheckoutRequest = {
  planId: string;
  cycle: BillingCycle;
  billing: BillingDetails;
};

export type CheckoutSession = {
  id: string;
  planId: string;
  cycle: BillingCycle;
  amountUsd: number;
  status: 'open' | 'approved' | 'rejected';
  /** Where to send the person to pay (hosted payment page). */
  redirectUrl: string;
  invoiceId?: string;
};

export type Member = {
  id: string;
  name: string;
  email: string;
  roles: Role[];
  status: 'active' | 'invited' | 'disabled';
  /** Only right after inviting: the link to share (demo mode has no email). */
  inviteUrl?: string;
};

/* ---------------- Platform (owner) ---------------- */

export type PlatformOrg = {
  id: string;
  name: string;
  planId: string;
  cycle: BillingCycle;
  status: SubscriptionStatus;
  createdAt: string;
  users: number;
  ordersThisMonth: number;
  includedOrders: number;
  mrrUsd: number;
  /** Network transactions this month. */
  txThisMonth: number;
  /** Orders still open on-chain (rent locked until closed). */
  openOrders: number;
};

export type PlatformMonth = {
  month: string; // YYYY-MM
  revenueUsd: number;
  orders: number;
  transactions: number;
  newOrgs: number;
  churnedOrgs: number;
};

export type PlatformStats = {
  orgs: PlatformOrg[];
  months: PlatformMonth[];
  network: {
    lamportsPerTx: number;
    rentLamportsPerOrder: number;
  };
  fixedCostsUsd: number;
};
