import type { OneTimeToken, OneTimeTokenPurpose, Organization, User } from './account.types';

export interface UserRepository {
  findById(id: string): Promise<User | undefined>;
  findByEmail(email: string): Promise<User | undefined>;
  findByWallet(wallet: string): Promise<User | undefined>;
  listByOrg(orgId: string): Promise<User[]>;
  save(user: User): Promise<User>;
}

export interface OrganizationRepository {
  findById(id: string): Promise<Organization | undefined>;
  save(org: Organization): Promise<Organization>;
}

export interface OneTimeTokenStore {
  /** Returns the clear-text token (to send by email); only its hash is stored. */
  issue(userId: string, purpose: OneTimeTokenPurpose, ttlMs: number): Promise<string>;
  /** Single use: returns the token record and marks it used, or undefined if invalid/expired/used. */
  consume(token: string, purpose: OneTimeTokenPurpose): Promise<OneTimeToken | undefined>;
  /** Looks a valid token up without using it (to show who an invitation is for). */
  peek(token: string, purpose: OneTimeTokenPurpose): Promise<OneTimeToken | undefined>;
}

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');
export const ORGANIZATION_REPOSITORY = Symbol('ORGANIZATION_REPOSITORY');
export const ONE_TIME_TOKEN_STORE = Symbol('ONE_TIME_TOKEN_STORE');
export const PASSWORD_HASHER = Symbol('PASSWORD_HASHER');
