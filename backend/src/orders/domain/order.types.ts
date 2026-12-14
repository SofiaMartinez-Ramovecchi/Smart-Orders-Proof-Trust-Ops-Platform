export type OrderStatus = 'Created' | 'Paid' | 'Shipping' | 'Delivered' | 'Received' | 'Canceled';

export type Party = { wallet: string; name: string };

export type OrderTimestamps = {
  createdAt: string;
  paidAt?: string;
  shippedAt?: string;
  deliveredAt?: string;
  receivedAt?: string;
};

export type Order = {
  id: string;
  orgId: string;
  number: number;
  title: string;
  details: string;
  amount: number;
  status: OrderStatus;
  /** `wallet` holds the party's identity id (signing identity). */
  parties: { customer: Party; finance: Party; logistics: Party };
  timestamps: OrderTimestamps;
  proofs: Partial<Record<OrderStatus, string>>;
};

/** Who is acting: identity id + roles. */
export type Actor = { id: string; roles: string[]; orgId?: string };
