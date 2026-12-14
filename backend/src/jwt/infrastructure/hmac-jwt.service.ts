import { createHmac, timingSafeEqual } from 'node:crypto';
import { InvalidJwtError, JwtService, SignJwtInput, SignedJwt, VerifiedJwt } from '@/jwt/domain';

const TTL_SECONDS = 8 * 60 * 60;
const b64url = (b: Buffer | string) => Buffer.from(b).toString('base64url');

let warned = false;
function secretFromEnv(): string {
  const s = process.env.JWT_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET (≥ 16 chars) is required in production');
  }
  if (!warned) {
    console.warn('[auth] JWT_SECRET not set: using an insecure development secret.');
    warned = true;
  }
  return 'dev-only-insecure-secret-change-me';
}

/** HS256 JWT with expiry. No external dependency. */
export class HmacJwtService implements JwtService {
  private readonly secret: string;

  constructor(secret?: string, private readonly ttlSeconds = TTL_SECONDS) {
    this.secret = secret ?? secretFromEnv();
  }

  async sign(input: SignJwtInput): Promise<SignedJwt> {
    const iat = Math.floor(Date.now() / 1000);
    const exp = iat + this.ttlSeconds;
    const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload = b64url(JSON.stringify({ sub: input.sub, sv: input.sv, iat, exp }));
    const sig = this.hmac(`${header}.${payload}`);
    return { token: `${header}.${payload}.${sig}`, expiresAt: new Date(exp * 1000) };
  }

  async verify(token: string): Promise<VerifiedJwt> {
    const parts = typeof token === 'string' ? token.split('.') : [];
    if (parts.length !== 3) throw new InvalidJwtError();
    const [header, payload, sig] = parts;
    const expected = Buffer.from(this.hmac(`${header}.${payload}`));
    const given = Buffer.from(sig);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) throw new InvalidJwtError();
    let h: { alg?: string };
    let p: { sub?: unknown; sv?: unknown; exp?: unknown };
    try {
      h = JSON.parse(Buffer.from(header, 'base64url').toString());
      p = JSON.parse(Buffer.from(payload, 'base64url').toString());
    } catch {
      throw new InvalidJwtError();
    }
    if (h.alg !== 'HS256') throw new InvalidJwtError();
    if (typeof p.sub !== 'string' || typeof p.sv !== 'number' || typeof p.exp !== 'number') throw new InvalidJwtError();
    if (p.exp * 1000 <= Date.now()) throw new InvalidJwtError();
    return { sub: p.sub, sv: p.sv, exp: p.exp };
  }

  private hmac(data: string) {
    return createHmac('sha256', this.secret).update(data).digest('base64url');
  }
}
