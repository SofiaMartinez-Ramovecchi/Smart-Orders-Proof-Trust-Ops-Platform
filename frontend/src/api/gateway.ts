import type {
  Challenge,
  CheckoutRequest,
  CheckoutSession,
  Directory,
  Identity,
  Invoice,
  Link,
  Member,
  NewOrderInput,
  Order,
  PlatformStats,
  RegisterInput,
  Role,
  Session,
  Subscription,
} from '@/domain/types';

/**
 * The frontend only knows the Gateway (docs/contracts/gateway.contract.json
 * and docs/contracts/orders.frontend.contract.json).
 * Two implementations: HttpGateway (real) and DemoGateway (in-browser).
 */
export interface Gateway {
  readonly mode: 'http' | 'demo';

  /* ---- Auth: email + password (signing key is an embedded wallet, hidden) ---- */
  register(input: RegisterInput): Promise<Session>;
  loginWithPassword(input: { email: string; password: string }): Promise<Session>;
  requestPasswordReset(email: string): Promise<void>;

  /* ---- Auth: advanced wallet login (challenge → sign → verify) ---- */
  requestChallenge(wallet: string): Promise<Challenge>;
  login(input: { publicKey: string; message: string; signature: string }): Promise<Session>;

  me(token: string): Promise<Identity>;
  updateProfile(token: string, input: { name?: string; email?: string }): Promise<Identity>;
  /** Changing the password signs out every other session; returns a fresh one. */
  changePassword(token: string, input: { current: string; next: string }): Promise<Session>;
  acceptInvite(input: { token: string; password: string; name?: string }): Promise<Session>;

  /* ---- Orders ---- */
  listOrders(token: string): Promise<Order[]>;
  getOrder(token: string, id: string): Promise<Order>;
  createOrder(token: string, input: NewOrderInput & { finance: string; logistics: string }): Promise<Order>;
  directory(token: string): Promise<Directory>;
  /** Follow a HATEOAS action link returned by the Gateway. */
  follow(token: string, link: Link): Promise<Order>;

  /* ---- Company admin: plan, payments, team ---- */
  subscription(token: string): Promise<Subscription>;
  invoices(token: string): Promise<Invoice[]>;
  invoice(token: string, id: string): Promise<Invoice>;
  /** Creates a hosted-checkout session; the browser then goes to `redirectUrl`. */
  startCheckout(token: string, req: CheckoutRequest): Promise<CheckoutSession>;
  checkoutStatus(token: string, id: string): Promise<CheckoutSession>;
  cancelSubscription(token: string): Promise<Subscription>;
  resumeSubscription(token: string): Promise<Subscription>;
  members(token: string): Promise<Member[]>;
  invite(token: string, input: { name: string; email: string; role: Role }): Promise<Member>;
  updateMember(token: string, id: string, input: { roles: Role[] }): Promise<Member>;
  /** Disables access immediately (sessions included). */
  removeMember(token: string, id: string): Promise<void>;

  /* ---- Platform owner ---- */
  platformStats(token: string): Promise<PlatformStats>;
}

export class GatewayError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}
