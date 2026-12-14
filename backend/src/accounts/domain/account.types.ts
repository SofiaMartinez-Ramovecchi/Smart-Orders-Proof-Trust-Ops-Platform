import type { Role } from '@/common/roles';

export type UserStatus = 'active' | 'invited' | 'disabled';

export type User = {
  id: string;
  type: 'account' | 'wallet';
  name: string;
  email?: string; // stored lower-case
  passwordHash?: string;
  wallet?: string;
  roles: Role[];
  orgId?: string;
  status: UserStatus;
  /** Bumped on password change / disable: older tokens stop working. */
  sessionVersion: number;
  failedLogins: number;
  lockedUntil?: number;
  createdAt: string;
};

export type Organization = {
  id: string;
  name: string;
  planId: string;
  status: 'trial' | 'active' | 'past_due' | 'canceled';
  trialEndsAt?: string;
  createdAt: string;
};

export type OneTimeTokenPurpose = 'invite' | 'password-reset';

export type OneTimeToken = {
  hash: string; // sha256 of the token; the token itself is never stored
  purpose: OneTimeTokenPurpose;
  userId: string;
  expiresAt: number;
  usedAt?: number;
};
