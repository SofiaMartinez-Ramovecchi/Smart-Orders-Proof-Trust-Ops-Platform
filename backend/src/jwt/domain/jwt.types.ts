export type SignJwtInput = {
  /** User id. */
  sub: string;
  /** Session version: bumping it on the user invalidates every older token. */
  sv: number;
};

export type SignedJwt = {
  token: string;
  expiresAt: Date;
};

export type VerifiedJwt = {
  sub: string;
  sv: number;
  exp: number;
};
