import { Inject, Injectable } from '@nestjs/common';
import { JWT_SERVICE, type JwtService } from '@/jwt/domain';
import type { User } from '@/accounts/domain';

export type SessionDto = { token: string; expiresAt: string };

@Injectable()
export class SessionService {
  constructor(@Inject(JWT_SERVICE) private readonly jwt: JwtService) {}

  async issue(user: User): Promise<SessionDto> {
    const signed = await this.jwt.sign({ sub: user.id, sv: user.sessionVersion });
    return { token: signed.token, expiresAt: signed.expiresAt.toISOString() };
  }
}
