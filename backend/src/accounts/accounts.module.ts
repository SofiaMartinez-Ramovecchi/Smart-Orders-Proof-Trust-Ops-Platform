import { Global, Module } from '@nestjs/common';
import { ONE_TIME_TOKEN_STORE, ORGANIZATION_REPOSITORY, PASSWORD_HASHER, USER_REPOSITORY } from '@/accounts/domain';
import {
  InMemoryOneTimeTokenStore,
  InMemoryOrganizationRepository,
  InMemoryUserRepository,
} from './infrastructure/in-memory.repositories';
import {
  PostgresOneTimeTokenStore,
  PostgresOrganizationRepository,
  PostgresUserRepository,
} from './infrastructure/postgres.repositories';
import { PG_POOL } from '@/database/database';
import type { Pool } from 'pg';
import { ScryptPasswordHasher } from './infrastructure/scrypt.password-hasher';
import { JwtProvider } from '@/jwt/jwt.provider';
import { SessionService } from './session.service';
import { AccountsService } from './accounts.service';
import { TeamService } from './team.service';
import { IdentityController, TeamController } from './http/identity.controller';
import { DemoSeed } from './demo-seed';

const infrastructure = [
  {
    provide: USER_REPOSITORY,
    inject: [PG_POOL],
    useFactory: (db: Pool | null) => (db ? new PostgresUserRepository(db) : new InMemoryUserRepository()),
  },
  {
    provide: ORGANIZATION_REPOSITORY,
    inject: [PG_POOL],
    useFactory: (db: Pool | null) => (db ? new PostgresOrganizationRepository(db) : new InMemoryOrganizationRepository()),
  },
  {
    provide: ONE_TIME_TOKEN_STORE,
    inject: [PG_POOL],
    useFactory: (db: Pool | null) => (db ? new PostgresOneTimeTokenStore(db) : new InMemoryOneTimeTokenStore()),
  },
  { provide: PASSWORD_HASHER, useClass: ScryptPasswordHasher },
  JwtProvider,
];

/** Identity & accounts context. Global so the AuthGuard and other contexts can load users. */
@Global()
@Module({
  controllers: [IdentityController, TeamController],
  providers: [...infrastructure, SessionService, AccountsService, TeamService, DemoSeed],
  exports: [...infrastructure, SessionService, AccountsService, TeamService],
})
export class AccountsModule {}
