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
import { GatewayError, type Gateway } from './gateway';

/**
 * Real Gateway client. Talks HTTP only (never to Solana directly) and
 * follows the HATEOAS links the Gateway returns.
 *
 * Routes follow docs/contracts/gateway.contract.json (`/api/...`) unless
 * the base URL already points at the gateway root used by the Caddyfile.
 */
export class HttpGateway implements Gateway {
  readonly mode = 'http' as const;

  constructor(private readonly baseUrl: string) {}

  private async request<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
    const { token, ...rest } = init;
    const res = await fetch(this.baseUrl.replace(/\/$/, '') + path, {
      ...rest,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...rest.headers,
      },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = body?.error;
      const code = typeof err === 'string' ? err : err?.code;
      const message = body?.message ?? err?.message ?? 'No pudimos completar la operación.';
      throw new GatewayError(message, res.status, code);
    }
    return body as T;
  }

  private async session(path: string, body: unknown): Promise<Session> {
    const res = await this.request<{
      token?: string;
      expiresAt?: string;
      session?: { token: string; expiresAt?: string };
      identity?: Identity;
    }>(path, { method: 'POST', body: JSON.stringify(body) });
    const token = res.session?.token ?? res.token;
    if (!token) throw new GatewayError('El servidor no devolvió una sesión.', 500);
    const identity = res.identity ?? (await this.me(token));
    return { token, expiresAt: res.session?.expiresAt ?? res.expiresAt, identity };
  }

  async updateProfile(token: string, input: { name?: string; email?: string }) {
    const body = await this.request<{ identity: Identity; _links: Identity['_links'] }>('/identity/me', {
      method: 'PATCH',
      token,
      body: JSON.stringify(input),
    });
    return { ...body.identity, _links: body._links ?? body.identity._links } as Identity;
  }

  async changePassword(token: string, input: { current: string; next: string }) {
    const res = await this.request<{ session?: { token: string; expiresAt?: string } }>('/identity/me/password', {
      method: 'POST',
      token,
      body: JSON.stringify(input),
    });
    const fresh = res?.session?.token ?? token;
    return { token: fresh, expiresAt: res?.session?.expiresAt, identity: await this.me(fresh) };
  }

  acceptInvite(input: { token: string; password: string; name?: string }) {
    return this.session('/auth/invite/accept', input);
  }

  register(input: RegisterInput) {
    return this.session('/auth/register', input);
  }

  loginWithPassword(input: { email: string; password: string }) {
    return this.session('/auth/login/password', input);
  }

  async requestPasswordReset(email: string) {
    await this.request('/auth/password/forgot', { method: 'POST', body: JSON.stringify({ email }) });
  }

  requestChallenge(wallet: string) {
    return this.request<Challenge>(`/auth/challenge?wallet=${encodeURIComponent(wallet)}`);
  }

  async login(input: { publicKey: string; message: string; signature: string }): Promise<Session> {
    // Backend DTO uses `publicKey`; the contract names it `wallet`. Send both.
    const body = await this.request<{
      token?: string;
      expiresAt?: string;
      session?: { token: string; expiresAt?: string };
      identity?: Identity;
      _links?: Record<string, Link>;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ ...input, wallet: input.publicKey }),
    });

    const token = body.session?.token ?? body.token;
    if (!token) throw new GatewayError('El servidor no devolvió una sesión.', 500);

    const identity = await this.me(token).catch(
      (): Identity => ({
        id: input.publicKey,
        type: 'wallet',
        name: 'Usuario',
        roles: ['customer'],
        _links: body._links ?? {},
      }),
    );
    return { token, expiresAt: body.session?.expiresAt ?? body.expiresAt, identity };
  }

  async me(token: string) {
    const body = await this.request<{ identity: Omit<Identity, '_links'> & { name?: string }; _links: Identity['_links'] }>(
      '/identity/me',
      { token },
    );
    return { ...body.identity, name: body.identity.name ?? 'Usuario', _links: body._links } as Identity;
  }

  listOrders(token: string) {
    return this.request<Order[]>('/orders', { token });
  }

  getOrder(token: string, id: string) {
    return this.request<Order>(`/orders/${encodeURIComponent(id)}`, { token });
  }

  createOrder(token: string, input: NewOrderInput & { finance: string; logistics: string }) {
    return this.request<Order>('/orders', { method: 'POST', token, body: JSON.stringify(input) });
  }

  directory(token: string) {
    return this.request<Directory>('/identity/directory', { token });
  }

  follow(token: string, link: Link) {
    return this.request<Order>(link.href, { method: link.method, token });
  }

  subscription(token: string) {
    return this.request<Subscription>('/billing/subscription', { token });
  }

  invoices(token: string) {
    return this.request<Invoice[]>('/billing/invoices', { token });
  }

  invoice(token: string, id: string) {
    return this.request<Invoice>(`/billing/invoices/${encodeURIComponent(id)}`, { token });
  }

  startCheckout(token: string, req: CheckoutRequest) {
    return this.request<CheckoutSession>('/billing/checkout', { method: 'POST', token, body: JSON.stringify(req) });
  }

  checkoutStatus(token: string, id: string) {
    return this.request<CheckoutSession>(`/billing/checkout/${encodeURIComponent(id)}`, { token });
  }

  cancelSubscription(token: string) {
    return this.request<Subscription>('/billing/subscription/cancel', { method: 'POST', token });
  }

  resumeSubscription(token: string) {
    return this.request<Subscription>('/billing/subscription/resume', { method: 'POST', token });
  }

  members(token: string) {
    return this.request<Member[]>('/org/members', { token });
  }

  invite(token: string, input: { name: string; email: string; role: Role }) {
    return this.request<Member>('/org/members', { method: 'POST', token, body: JSON.stringify(input) });
  }

  updateMember(token: string, id: string, input: { roles: Role[] }) {
    return this.request<Member>(`/org/members/${encodeURIComponent(id)}`, { method: 'PATCH', token, body: JSON.stringify(input) });
  }

  async removeMember(token: string, id: string) {
    await this.request(`/org/members/${encodeURIComponent(id)}`, { method: 'DELETE', token });
  }

  platformStats(token: string) {
    return this.request<PlatformStats>('/admin/platform/stats', { token });
  }
}
