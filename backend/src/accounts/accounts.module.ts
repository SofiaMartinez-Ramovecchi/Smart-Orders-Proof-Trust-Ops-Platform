import { Global, Module } from '@nestjs/common';
import { ONE_TIME_TOKEN_STORE, ORGANIZATION_REPOSITORY, PASSWORD_HASHER, USER_REPOSITORY } from '@/accounts/domain';
import {
  InMemoryOneTimeTokenStore,
  InMemoryOrganizationRepository,
  InMemoryUserRepository,
} from './infrastructure/in-memory.repositories';
import { ScryptPasswordHasher } from './infrastructure/scrypt.password-hasher';
import { JwtProvider } from '@/jwt/jwt.provider';
import { SessionService } from './session.service';
import { AccountsService } from './accounts.service';
import { TeamService } from './team.service';
import { IdentityController, TeamController } from './http/identity.controller';
import { DemoSeed } from './demo-seed';

const infrastructure = [
  { provide: USER_REPOSITORY, useClass: InMemoryUserRepository },
  { provide: ORGANIZATION_REPOSITORY, useClass: InMemoryOrganizationRepository },
  { provide: ONE_TIME_TOKEN_STORE, useClass: InMemoryOneTimeTokenStore },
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
