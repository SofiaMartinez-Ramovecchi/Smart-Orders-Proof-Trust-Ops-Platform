import type { Challenge, Directory, Identity, Link, NewOrderInput, Order, Session } from '@/domain/types';

/**
 * The frontend only knows the Gateway (docs/contracts/gateway.contract.json).
 * Two implementations exist: HttpGateway (real) and DemoGateway (in-browser).
 */
export interface Gateway {
  readonly mode: 'http' | 'demo';
  requestChallenge(wallet: string): Promise<Challenge>;
  login(input: { publicKey: string; message: string; signature: string }): Promise<Session>;
  me(token: string): Promise<Identity>;
  listOrders(token: string): Promise<Order[]>;
  getOrder(token: string, id: string): Promise<Order>;
  createOrder(token: string, input: NewOrderInput & { finance: string; logistics: string }): Promise<Order>;
  directory(token: string): Promise<Directory>;
  /** Follow a HATEOAS action link returned by the Gateway. */
  follow(token: string, link: Link): Promise<Order>;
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
