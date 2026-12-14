import { randomBytes } from 'node:crypto';
import { Challenge, ChallengeService, InvalidChallengeError } from '@/challenge/domain';

const TTL_MS = 5 * 60 * 1000;

type Issued = { wallet?: string; expiresAt: number };

export class InMemoryChallengeService implements ChallengeService {
  private readonly issued = new Map<string, Issued>();

  async create(wallet?: string): Promise<Challenge> {
    this.sweep();
    const nonce = randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + TTL_MS);
    const value = [
      'Smart Orders — iniciar sesión',
      `wallet: ${wallet ?? 'cualquiera'}`,
      `nonce: ${nonce}`,
      `vence: ${expiresAt.toISOString()}`,
    ].join('\n');
    this.issued.set(value, { wallet, expiresAt: expiresAt.getTime() });
    return { value, expiresAt };
  }

  async consume(challenge: string, wallet?: string): Promise<void> {
    const entry = this.issued.get(challenge);
    if (!entry) throw new InvalidChallengeError();
    // Single use: remove before any other check so a failed attempt burns it too.
    this.issued.delete(challenge);
    if (Date.now() > entry.expiresAt) throw new InvalidChallengeError();
    if (entry.wallet && wallet && entry.wallet !== wallet) throw new InvalidChallengeError();
  }

  private sweep() {
    const now = Date.now();
    for (const [k, v] of this.issued) if (v.expiresAt < now) this.issued.delete(k);
  }
}
