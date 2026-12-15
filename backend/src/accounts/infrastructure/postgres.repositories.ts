import { createHash, randomBytes } from 'node:crypto';
import type { Pool } from 'pg';
import type {
  OneTimeToken,
  OneTimeTokenPurpose,
  OneTimeTokenStore,
  Organization,
  OrganizationRepository,
  User,
  UserRepository,
} from '@/accounts/domain';
import type { Role } from '@/common/roles';

type UserRow = {
  id: string;
  type: User['type'];
  name: string;
  email: string | null;
  password_hash: string | null;
  wallet: string | null;
  roles: string[];
  org_id: string | null;
  status: User['status'];
  session_version: number;
  failed_logins: number;
  locked_until: string | null; // bigint arrives as string
  created_at: Date;
};

const toUser = (r: UserRow): User => ({
  id: r.id,
  type: r.type,
  name: r.name,
  ...(r.email != null && { email: r.email }),
  ...(r.password_hash != null && { passwordHash: r.password_hash }),
  ...(r.wallet != null && { wallet: r.wallet }),
  roles: r.roles as Role[],
  ...(r.org_id != null && { orgId: r.org_id }),
  status: r.status,
  sessionVersion: r.session_version,
  failedLogins: r.failed_logins,
  ...(r.locked_until != null && { lockedUntil: Number(r.locked_until) }),
  createdAt: r.created_at.toISOString(),
});

export class PostgresUserRepository implements UserRepository {
  constructor(private readonly db: Pool) {}

  private async one(where: string, value: string) {
    const { rows } = await this.db.query<UserRow>(`SELECT * FROM users WHERE ${where} = $1`, [value]);
    return rows[0] && toUser(rows[0]);
  }
  findById(id: string) {
    return this.one('id', id);
  }
  findByEmail(email: string) {
    return this.one('email', email);
  }
  findByWallet(wallet: string) {
    return this.one('wallet', wallet);
  }
  async listByOrg(orgId: string) {
    const { rows } = await this.db.query<UserRow>('SELECT * FROM users WHERE org_id = $1 ORDER BY created_at, id', [orgId]);
    return rows.map(toUser);
  }
  async save(u: User) {
    const { rows } = await this.db.query<UserRow>(
      `INSERT INTO users (id, type, name, email, password_hash, wallet, roles, org_id, status,
                          session_version, failed_logins, locked_until, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       ON CONFLICT (id) DO UPDATE SET
         type = EXCLUDED.type, name = EXCLUDED.name, email = EXCLUDED.email,
         password_hash = EXCLUDED.password_hash, wallet = EXCLUDED.wallet, roles = EXCLUDED.roles,
         org_id = EXCLUDED.org_id, status = EXCLUDED.status, session_version = EXCLUDED.session_version,
         failed_logins = EXCLUDED.failed_logins, locked_until = EXCLUDED.locked_until
       RETURNING *`,
      [
        u.id, u.type, u.name, u.email ?? null, u.passwordHash ?? null, u.wallet ?? null, u.roles,
        u.orgId ?? null, u.status, u.sessionVersion, u.failedLogins, u.lockedUntil ?? null, u.createdAt,
      ],
    );
    return toUser(rows[0]);
  }
}

type OrgRow = { id: string; name: string; plan_id: string; status: Organization['status']; trial_ends_at: Date | null; created_at: Date };

const toOrg = (r: OrgRow): Organization => ({
  id: r.id,
  name: r.name,
  planId: r.plan_id,
  status: r.status,
  ...(r.trial_ends_at != null && { trialEndsAt: r.trial_ends_at.toISOString() }),
  createdAt: r.created_at.toISOString(),
});

export class PostgresOrganizationRepository implements OrganizationRepository {
  constructor(private readonly db: Pool) {}

  async findById(id: string) {
    const { rows } = await this.db.query<OrgRow>('SELECT * FROM organizations WHERE id = $1', [id]);
    return rows[0] && toOrg(rows[0]);
  }
  async save(o: Organization) {
    const { rows } = await this.db.query<OrgRow>(
      `INSERT INTO organizations (id, name, plan_id, status, trial_ends_at, created_at)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name, plan_id = EXCLUDED.plan_id, status = EXCLUDED.status, trial_ends_at = EXCLUDED.trial_ends_at
       RETURNING *`,
      [o.id, o.name, o.planId, o.status, o.trialEndsAt ?? null, o.createdAt],
    );
    return toOrg(rows[0]);
  }
}

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

type TokenRow = { hash: string; purpose: OneTimeTokenPurpose; user_id: string; expires_at: string; used_at: string | null };

export class PostgresOneTimeTokenStore implements OneTimeTokenStore {
  constructor(private readonly db: Pool) {}

  async issue(userId: string, purpose: OneTimeTokenPurpose, ttlMs: number) {
    const token = randomBytes(32).toString('base64url');
    await this.db.query('INSERT INTO one_time_tokens (hash, purpose, user_id, expires_at) VALUES ($1,$2,$3,$4)', [
      sha256(token), purpose, userId, Date.now() + ttlMs,
    ]);
    return token;
  }

  async peek(token: string, purpose: OneTimeTokenPurpose): Promise<OneTimeToken | undefined> {
    if (typeof token !== 'string' || !token) return undefined;
    const { rows } = await this.db.query<TokenRow>(
      'SELECT * FROM one_time_tokens WHERE hash = $1 AND purpose = $2 AND used_at IS NULL AND expires_at >= $3',
      [sha256(token), purpose, Date.now()],
    );
    const r = rows[0];
    return r && { hash: r.hash, purpose: r.purpose, userId: r.user_id, expiresAt: Number(r.expires_at) };
  }

  /** One atomic UPDATE: two concurrent requests can never both consume the same token. */
  async consume(token: string, purpose: OneTimeTokenPurpose): Promise<OneTimeToken | undefined> {
    if (typeof token !== 'string' || !token) return undefined;
    const now = Date.now();
    const { rows } = await this.db.query<TokenRow>(
      `UPDATE one_time_tokens SET used_at = $3
       WHERE hash = $1 AND purpose = $2 AND used_at IS NULL AND expires_at >= $3
       RETURNING *`,
      [sha256(token), purpose, now],
    );
    const r = rows[0];
    return r && { hash: r.hash, purpose: r.purpose, userId: r.user_id, expiresAt: Number(r.expires_at), usedAt: now };
  }
}
