import { Inject, Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  isValidEmail,
  normalizeEmail,
  ONE_TIME_TOKEN_STORE,
  ORGANIZATION_REPOSITORY,
  PASSWORD_HASHER,
  passwordProblem,
  USER_REPOSITORY,
  type OneTimeTokenStore,
  type Organization,
  type OrganizationRepository,
  type PasswordHasher,
  type User,
  type UserRepository,
} from '@/accounts/domain';
import { ApiError, badRequest, conflict, forbidden, notFound, unauthorized } from '@/common/api-error';
import { SessionService } from './session.service';
import { presentIdentity } from './identity.presenter';
import { DEFAULT_PLAN, founderRoles, PLAN_IDS, planRules } from '@/common/plans';

export { PLAN_IDS } from '@/common/plans';
export const MAX_FAILED_LOGINS = 5;
export const LOCK_MS = 15 * 60 * 1000;
const TRIAL_DAYS = 14;
const RESET_TTL_MS = 60 * 60 * 1000;

const INVALID_CREDENTIALS = () => unauthorized('INVALID_CREDENTIALS', 'El email o la contraseña no son correctos.');
const isDev = () => process.env.NODE_ENV !== 'production';

@Injectable()
export class AccountsService {
  private readonly logger = new Logger('Accounts');
  /** Used to spend the same time when the email does not exist (no user enumeration). */
  private dummyHash?: Promise<string>;

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(ORGANIZATION_REPOSITORY) private readonly orgs: OrganizationRepository,
    @Inject(ONE_TIME_TOKEN_STORE) private readonly tokens: OneTimeTokenStore,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
    private readonly sessions: SessionService,
  ) {}

  /* ---------------- helpers ---------------- */

  async identity(user: User) {
    const org = user.orgId ? await this.orgs.findById(user.orgId) : undefined;
    return presentIdentity(user, org);
  }

  private async sessionResponse(user: User) {
    const session = await this.sessions.issue(user);
    return { session, ...(await this.identity(user)) };
  }

  private cleanName(name: unknown, field = 'nombre') {
    const n = typeof name === 'string' ? name.trim().replace(/\s+/g, ' ') : '';
    if (!n || n.length > 80) throw badRequest('NAME_INVALID', `Escribí un ${field} de hasta 80 letras.`);
    return n;
  }

  private async assertEmailFree(email: string, exceptUserId?: string) {
    const existing = await this.users.findByEmail(email);
    if (existing && existing.id !== exceptUserId) throw conflict('EMAIL_TAKEN', 'Ya hay una cuenta con ese email.');
  }

  /* ---------------- register / login ---------------- */

  async register(input: { name?: unknown; company?: unknown; email?: unknown; password?: unknown; plan?: unknown }) {
    const name = this.cleanName(input.name);
    const company = this.cleanName(input.company, 'nombre de empresa');
    const email = normalizeEmail(input.email);
    if (!isValidEmail(email)) throw badRequest('EMAIL_INVALID', 'Revisá el email: parece que le falta algo.');
    const problem = passwordProblem(input.password);
    if (problem) throw badRequest('WEAK_PASSWORD', problem);
    const planId = typeof input.plan === 'string' && PLAN_IDS.includes(input.plan) ? input.plan : DEFAULT_PLAN;
    await this.assertEmailFree(email);

    const now = new Date();
    const org: Organization = {
      id: randomUUID(),
      name: company,
      planId,
      status: 'trial',
      trialEndsAt: new Date(now.getTime() + TRIAL_DAYS * 86_400_000).toISOString(),
      createdAt: now.toISOString(),
    };
    await this.orgs.save(org);
    const user = await this.users.save({
      id: randomUUID(),
      type: 'account',
      name,
      email,
      passwordHash: await this.hasher.hash(input.password as string),
      roles: founderRoles(planRules(planId)),
      orgId: org.id,
      status: 'active',
      sessionVersion: 0,
      failedLogins: 0,
      createdAt: now.toISOString(),
    });
    return this.sessionResponse(user);
  }

  async loginWithPassword(input: { email?: unknown; password?: unknown }) {
    const email = normalizeEmail(input.email);
    const password = typeof input.password === 'string' ? input.password : '';
    const user = email ? await this.users.findByEmail(email) : undefined;

    if (!user || !user.passwordHash) {
      this.dummyHash ??= this.hasher.hash('dummy-password-0');
      await this.hasher.verify(password, await this.dummyHash);
      throw INVALID_CREDENTIALS();
    }
    if (user.lockedUntil && user.lockedUntil > Date.now()) {
      throw new ApiError(423, 'ACCOUNT_LOCKED', 'Hubo demasiados intentos. Esperá 15 minutos y probá de nuevo.');
    }
    if (!(await this.hasher.verify(password, user.passwordHash))) {
      user.failedLogins += 1;
      if (user.failedLogins >= MAX_FAILED_LOGINS) {
        user.failedLogins = 0;
        user.lockedUntil = Date.now() + LOCK_MS;
      }
      await this.users.save(user);
      throw INVALID_CREDENTIALS();
    }
    if (user.status !== 'active') {
      throw forbidden('Tu acceso está desactivado. Hablá con la administración de tu empresa.');
    }
    user.failedLogins = 0;
    user.lockedUntil = undefined;
    await this.users.save(user);
    return this.sessionResponse(user);
  }

  /** Wallet users are created the first time they prove control of a wallet. */
  async loginWithWallet(wallet: string) {
    let user = await this.users.findByWallet(wallet);
    if (!user) {
      user = await this.users.save({
        id: randomUUID(),
        type: 'wallet',
        name: `Billetera ${wallet.slice(0, 4)}…${wallet.slice(-4)}`,
        wallet,
        roles: ['customer'],
        status: 'active',
        sessionVersion: 0,
        failedLogins: 0,
        createdAt: new Date().toISOString(),
      });
    }
    if (user.status !== 'active') throw forbidden('Tu acceso está desactivado. Hablá con la administración de tu empresa.');
    return this.sessionResponse(user);
  }

  /* ---------------- password reset & invites ---------------- */

  async requestPasswordReset(emailInput: unknown) {
    const email = normalizeEmail(emailInput);
    const user = email ? await this.users.findByEmail(email) : undefined;
    if (!user || user.type !== 'account' || user.status !== 'active') return;
    const token = await this.tokens.issue(user.id, 'password-reset', RESET_TTL_MS);
    // TODO(email): send by email. In development it is logged so the flow can be tested.
    if (isDev()) this.logger.log(`[dev] Enlace para restablecer contraseña: /#/restablecer?token=${token}`);
  }

  async resetPassword(input: { token?: unknown; password?: unknown }) {
    const problem = passwordProblem(input.password);
    if (problem) throw badRequest('WEAK_PASSWORD', problem);
    const rec = await this.tokens.consume(String(input.token ?? ''), 'password-reset');
    const user = rec && (await this.users.findById(rec.userId));
    if (!user || user.status !== 'active') throw badRequest('TOKEN_INVALID', 'El enlace venció o ya se usó. Pedí uno nuevo.');
    user.passwordHash = await this.hasher.hash(input.password as string);
    user.sessionVersion += 1;
    user.failedLogins = 0;
    user.lockedUntil = undefined;
    await this.users.save(user);
    return this.sessionResponse(user);
  }

  /** Who an invitation is for, without using it. Same answer for unknown and used tokens. */
  async inviteInfo(token: unknown) {
    const rec = await this.tokens.peek(String(token ?? ''), 'invite');
    const user = rec && (await this.users.findById(rec.userId));
    if (!user || user.status !== 'invited') throw notFound('La invitación venció o ya se usó. Pedí una nueva.');
    const org = user.orgId ? await this.orgs.findById(user.orgId) : undefined;
    return { name: user.name, email: user.email ?? '', organization: org?.name ?? '' };
  }

  async acceptInvite(input: { token?: unknown; password?: unknown; name?: unknown }) {
    const problem = passwordProblem(input.password);
    if (problem) throw badRequest('WEAK_PASSWORD', problem);
    const rec = await this.tokens.consume(String(input.token ?? ''), 'invite');
    const user = rec && (await this.users.findById(rec.userId));
    if (!user || user.status !== 'invited') throw badRequest('TOKEN_INVALID', 'La invitación venció o ya se usó. Pedí una nueva.');
    if (input.name !== undefined && input.name !== '') user.name = this.cleanName(input.name);
    user.passwordHash = await this.hasher.hash(input.password as string);
    user.status = 'active';
    user.sessionVersion += 1;
    await this.users.save(user);
    return this.sessionResponse(user);
  }

  /* ---------------- profile ---------------- */

  async updateProfile(user: User, input: { name?: unknown; email?: unknown }) {
    if (input.name !== undefined) user.name = this.cleanName(input.name);
    if (input.email !== undefined) {
      if (user.type !== 'account') throw badRequest('EMAIL_NOT_SUPPORTED', 'Esta cuenta entra con billetera y no usa email.');
      const email = normalizeEmail(input.email);
      if (!isValidEmail(email)) throw badRequest('EMAIL_INVALID', 'Revisá el email: parece que le falta algo.');
      await this.assertEmailFree(email, user.id);
      user.email = email;
    }
    await this.users.save(user);
    return this.identity(user);
  }

  async changePassword(user: User, input: { current?: unknown; next?: unknown }) {
    if (!user.passwordHash) throw badRequest('NO_PASSWORD', 'Esta cuenta entra con billetera y no tiene contraseña.');
    if (!(await this.hasher.verify(String(input.current ?? ''), user.passwordHash))) {
      throw badRequest('WRONG_PASSWORD', 'La contraseña actual no es correcta.');
    }
    const problem = passwordProblem(input.next);
    if (problem) throw badRequest('WEAK_PASSWORD', problem);
    user.passwordHash = await this.hasher.hash(input.next as string);
    user.sessionVersion += 1; // signs out every other session
    await this.users.save(user);
    return { session: await this.sessions.issue(user) };
  }
}
