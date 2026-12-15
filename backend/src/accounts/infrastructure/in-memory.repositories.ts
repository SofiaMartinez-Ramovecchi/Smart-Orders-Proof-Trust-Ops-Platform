import { createHash, randomBytes } from 'node:crypto';
import type {
  OneTimeToken,
  OneTimeTokenPurpose,
  OneTimeTokenStore,
  Organization,
  OrganizationRepository,
  User,
  UserRepository,
} from '@/accounts/domain';

const clone = <T>(v: T): T => structuredClone(v);

export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, User>();
  async findById(id: string) {
    const u = this.users.get(id);
    return u && clone(u);
  }
  async findByEmail(email: string) {
    for (const u of this.users.values()) if (u.email === email) return clone(u);
    return undefined;
  }
  async findByWallet(wallet: string) {
    for (const u of this.users.values()) if (u.wallet === wallet) return clone(u);
    return undefined;
  }
  async listByOrg(orgId: string) {
    return [...this.users.values()].filter((u) => u.orgId === orgId).map(clone);
  }
  async save(user: User) {
    this.users.set(user.id, clone(user));
    return clone(user);
  }
}

export class InMemoryOrganizationRepository implements OrganizationRepository {
  private readonly orgs = new Map<string, Organization>();
  async findById(id: string) {
    const o = this.orgs.get(id);
    return o && clone(o);
  }
  async save(org: Organization) {
    this.orgs.set(org.id, clone(org));
    return clone(org);
  }
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

export class InMemoryOneTimeTokenStore implements OneTimeTokenStore {
  private readonly tokens = new Map<string, OneTimeToken>();

  async issue(userId: string, purpose: OneTimeTokenPurpose, ttlMs: number) {
    const token = randomBytes(32).toString('base64url');
    this.tokens.set(sha256(token), { hash: sha256(token), purpose, userId, expiresAt: Date.now() + ttlMs });
    return token;
  }

  async peek(token: string, purpose: OneTimeTokenPurpose) {
    if (typeof token !== 'string' || !token) return undefined;
    const rec = this.tokens.get(sha256(token));
    if (!rec || rec.purpose !== purpose || rec.usedAt || rec.expiresAt < Date.now()) return undefined;
    return clone(rec);
  }

  async consume(token: string, purpose: OneTimeTokenPurpose) {
    if (typeof token !== 'string' || !token) return undefined;
    const rec = this.tokens.get(sha256(token));
    if (!rec || rec.purpose !== purpose || rec.usedAt || rec.expiresAt < Date.now()) return undefined;
    rec.usedAt = Date.now();
    return clone(rec);
  }
}
