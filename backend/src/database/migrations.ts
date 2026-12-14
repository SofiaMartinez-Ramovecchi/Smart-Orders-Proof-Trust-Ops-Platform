/**
 * Schema migrations, applied in order at boot (ADR-010: PostgreSQL holds the details,
 * the blockchain holds the fingerprints). Never edit a published migration: add a new one.
 * Kept in TypeScript (not .sql files) so `nest build` ships them without asset copying.
 */
export const MIGRATIONS: ReadonlyArray<{ id: string; sql: string }> = [
  {
    id: '001_accounts_and_orders',
    sql: `
      CREATE TABLE organizations (
        id             text PRIMARY KEY,
        name           text NOT NULL,
        plan_id        text NOT NULL,
        status         text NOT NULL,
        trial_ends_at  timestamptz,
        created_at     timestamptz NOT NULL
      );

      CREATE TABLE users (
        id               text PRIMARY KEY,
        type             text NOT NULL CHECK (type IN ('account', 'wallet')),
        name             text NOT NULL,
        email            text,
        password_hash    text,
        wallet           text,
        roles            text[] NOT NULL,
        org_id           text REFERENCES organizations(id),
        status           text NOT NULL,
        session_version  integer NOT NULL DEFAULT 0,
        failed_logins    integer NOT NULL DEFAULT 0,
        locked_until     bigint,
        created_at       timestamptz NOT NULL
      );
      CREATE UNIQUE INDEX users_email_key  ON users (email)  WHERE email  IS NOT NULL;
      CREATE UNIQUE INDEX users_wallet_key ON users (wallet) WHERE wallet IS NOT NULL;
      CREATE INDEX users_org_idx ON users (org_id);

      CREATE TABLE one_time_tokens (
        hash        text PRIMARY KEY,
        purpose     text NOT NULL,
        user_id     text NOT NULL REFERENCES users(id),
        expires_at  bigint NOT NULL,
        used_at     bigint
      );

      CREATE TABLE order_counters (
        org_id  text PRIMARY KEY,
        last    integer NOT NULL
      );

      CREATE TABLE orders (
        id          text PRIMARY KEY,
        seq         bigserial,
        org_id      text NOT NULL,
        number      integer NOT NULL,
        title       text NOT NULL,
        details     text NOT NULL,
        amount      numeric NOT NULL,
        status      text NOT NULL,
        parties     jsonb NOT NULL,
        timestamps  jsonb NOT NULL,
        proofs      jsonb NOT NULL,
        UNIQUE (org_id, number)
      );
      CREATE INDEX orders_org_idx ON orders (org_id);
    `,
  },
];
