import { Inject, Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  isValidEmail,
  normalizeEmail,
  ONE_TIME_TOKEN_STORE,
  USER_REPOSITORY,
  type OneTimeTokenStore,
  type User,
  type UserRepository,
} from '@/accounts/domain';
import { badRequest, conflict, forbidden, notFound } from '@/common/api-error';
import { isAssignableRole, type Role } from '@/common/roles';
import { presentMember } from './identity.presenter';

const INVITE_TTL_MS = 7 * 86_400_000;

@Injectable()
export class TeamService {
  private readonly logger = new Logger('Team');

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(ONE_TIME_TOKEN_STORE) private readonly tokens: OneTimeTokenStore,
  ) {}

  private requireAdmin(actor: User) {
    if (!actor.orgId || !actor.roles.includes('admin')) {
      throw forbidden('Solo la administración de la empresa puede hacer esto.');
    }
    return actor.orgId;
  }

  private async target(actor: User, id: string) {
    const orgId = this.requireAdmin(actor);
    const user = await this.users.findById(id);
    if (!user || user.orgId !== orgId) throw notFound('No encontramos a esa persona en tu empresa.');
    return user;
  }

  private async activeAdmins(orgId: string) {
    return (await this.users.listByOrg(orgId)).filter((u) => u.status === 'active' && u.roles.includes('admin'));
  }

  async list(actor: User) {
    const orgId = this.requireAdmin(actor);
    return (await this.users.listByOrg(orgId)).map(presentMember);
  }

  async invite(actor: User, input: { name?: unknown; email?: unknown; role?: unknown }) {
    const orgId = this.requireAdmin(actor);
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    if (!name || name.length > 80) throw badRequest('NAME_INVALID', 'Escribí el nombre de la persona.');
    const email = normalizeEmail(input.email);
    if (!isValidEmail(email)) throw badRequest('EMAIL_INVALID', 'Revisá el email: parece que le falta algo.');
    if (!isAssignableRole(input.role)) throw badRequest('ROLE_INVALID', 'Elegí qué va a hacer esta persona.');
    if (await this.users.findByEmail(email)) throw conflict('EMAIL_TAKEN', 'Ya hay una cuenta con ese email.');

    const user = await this.users.save({
      id: randomUUID(),
      type: 'account',
      name,
      email,
      roles: [input.role],
      orgId,
      status: 'invited',
      sessionVersion: 0,
      failedLogins: 0,
      createdAt: new Date().toISOString(),
    });
    const token = await this.tokens.issue(user.id, 'invite', INVITE_TTL_MS);
    const inviteUrl = `/#/invitacion?token=${token}`;
    // TODO(email): send the invitation by email.
    if (process.env.NODE_ENV !== 'production') this.logger.log(`[dev] Invitación para ${email}: ${inviteUrl}`);
    return { ...presentMember(user), inviteUrl };
  }

  async updateRoles(actor: User, id: string, input: { roles?: unknown }) {
    const user = await this.target(actor, id);
    const roles = Array.isArray(input.roles) ? [...new Set(input.roles)] : [];
    if (!roles.length || !roles.every(isAssignableRole)) {
      throw badRequest('ROLE_INVALID', 'Elegí al menos un permiso válido.');
    }
    if (user.roles.includes('admin') && !roles.includes('admin') && user.status === 'active') {
      const admins = await this.activeAdmins(user.orgId!);
      if (admins.length <= 1) {
        throw conflict('LAST_ADMIN', 'Tiene que quedar al menos una persona con permiso de administración.');
      }
    }
    user.roles = roles as Role[];
    await this.users.save(user);
    return presentMember(user);
  }

  async disable(actor: User, id: string) {
    const user = await this.target(actor, id);
    if (user.id === actor.id) throw conflict('CANNOT_REMOVE_SELF', 'No podés quitarte el acceso a vos mismo.');
    if (user.roles.includes('admin') && user.status === 'active') {
      const admins = await this.activeAdmins(user.orgId!);
      if (admins.length <= 1) {
        throw conflict('LAST_ADMIN', 'Tiene que quedar al menos una persona con permiso de administración.');
      }
    }
    user.status = 'disabled';
    user.sessionVersion += 1; // kicks out any open session immediately
    await this.users.save(user);
  }

  /** Active org members with a given role, for the new-order form. */
  async directory(actor: User) {
    if (!actor.orgId) return { finance: [], logistics: [] };
    const members = (await this.users.listByOrg(actor.orgId)).filter((u) => u.status === 'active');
    const pick = (role: Role) => members.filter((u) => u.roles.includes(role)).map((u) => ({ wallet: u.id, name: u.name }));
    return { finance: pick('finance'), logistics: pick('logistics') };
  }
}
