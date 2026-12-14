import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from './public.decorator';
import { JWT_SERVICE, type JwtService } from '@/jwt/domain';
import { USER_REPOSITORY, type UserRepository } from '@/accounts/domain';
import { unauthorized } from '@/common/api-error';

const EXPIRED = () => unauthorized('UNAUTHENTICATED', 'Tu sesión venció. Volvé a entrar.');

/**
 * Global guard: every route needs a valid Bearer token unless marked @Public().
 * The user is reloaded on every request, so disabling a person or changing a
 * password (session version bump) takes effect immediately.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(JWT_SERVICE) private readonly jwt: JwtService,
    @Inject(USER_REPOSITORY) private readonly users: UserRepository,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest();
    const header: string = req.headers?.authorization ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw EXPIRED();

    let claims: { sub: string; sv: number };
    try {
      claims = await this.jwt.verify(token);
    } catch {
      throw EXPIRED();
    }
    const user = await this.users.findById(claims.sub);
    if (!user || user.status !== 'active' || user.sessionVersion !== claims.sv) throw EXPIRED();
    req.user = user;
    return true;
  }
}
