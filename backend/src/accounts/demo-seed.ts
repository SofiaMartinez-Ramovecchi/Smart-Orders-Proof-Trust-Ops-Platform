import { Inject, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  normalizeEmail,
  ORGANIZATION_REPOSITORY,
  PASSWORD_HASHER,
  passwordProblem,
  USER_REPOSITORY,
  type OrganizationRepository,
  type PasswordHasher,
  type UserRepository,
} from '@/accounts/domain';
import type { Role } from '@/common/roles';

/**
 * Optional boot data (in-memory store starts empty):
 *  - OWNER_EMAIL + OWNER_PASSWORD → platform owner account.
 *  - DEMO_PASSWORD → a demo company with one person per role, emails
 *    {admin,finanzas,logistica,gerencia,cliente,legal}@demo.local sharing that password.
 * Both are skipped when the variables are not set. Never enable DEMO_* in production.
 */
@Injectable()
export class DemoSeed implements OnApplicationBootstrap {
  private readonly logger = new Logger('Seed');

  constructor(
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
    @Inject(ORGANIZATION_REPOSITORY) private readonly orgs: OrganizationRepository,
    @Inject(PASSWORD_HASHER) private readonly hasher: PasswordHasher,
  ) {}

  async onApplicationBootstrap() {
    await this.seedOwner();
    await this.seedDemo();
  }

  private async create(email: string, name: string, password: string, roles: Role[], orgId?: string) {
    if (await this.users.findByEmail(email)) return;
    await this.users.save({
      id: randomUUID(),
      type: 'account',
      name,
      email,
      passwordHash: await this.hasher.hash(password),
      roles,
      orgId,
      status: 'active',
      sessionVersion: 0,
      failedLogins: 0,
      createdAt: new Date().toISOString(),
    });
  }

  private async seedOwner() {
    const email = normalizeEmail(process.env.OWNER_EMAIL);
    const password = process.env.OWNER_PASSWORD;
    if (!email || !password) return;
    const problem = passwordProblem(password);
    if (problem) return this.logger.warn(`OWNER_PASSWORD ignorada: ${problem}`);
    await this.create(email, 'Equipo Smart Orders', password, ['owner']);
    this.logger.log(`Cuenta de plataforma lista: ${email}`);
  }

  private async seedDemo() {
    const password = process.env.DEMO_PASSWORD;
    if (!password) return;
    if (process.env.NODE_ENV === 'production') return this.logger.warn('DEMO_PASSWORD ignorada en producción.');
    const problem = passwordProblem(password);
    if (problem) return this.logger.warn(`DEMO_PASSWORD ignorada: ${problem}`);
    const org = await this.orgs.save({
      id: 'org-demo',
      name: 'Comercial del Sur (demo)',
      planId: 'profesional',
      status: 'active',
      createdAt: new Date().toISOString(),
    });
    const people: Array<[string, string, Role[]]> = [
      ['admin', 'Andrea (Administración)', ['admin', 'manager']],
      ['finanzas', 'Marta (Finanzas)', ['finance']],
      ['logistica', 'Carlos (Logística)', ['logistics']],
      ['gerencia', 'Laura (Gerencia)', ['manager']],
      ['cliente', 'Ferretería Don José', ['customer']],
      ['legal', 'Dra. Paula (Consultoría legal)', ['legal']],
    ];
    for (const [user, name, roles] of people) await this.create(`${user}@demo.local`, name, password, roles, org.id);
    this.logger.log('Empresa demo lista: {admin,finanzas,logistica,gerencia,cliente}@demo.local');
  }
}
