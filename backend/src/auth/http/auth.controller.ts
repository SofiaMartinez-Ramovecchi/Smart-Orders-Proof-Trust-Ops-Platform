import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query } from '@nestjs/common';
import { LoginService } from '@/auth/domain';
import { LoginDto } from '@/auth/http/login.dto';
import { Public } from '../public.decorator';
import { CHALLENGE_SERVICE, type ChallengeService } from '@/challenge/domain';
import { AccountsService } from '@/accounts/accounts.service';
import { ApiError, badRequest } from '@/common/api-error';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly loginService: LoginService,
    private readonly accounts: AccountsService,
    @Inject(CHALLENGE_SERVICE) private readonly challenges: ChallengeService,
  ) {}

  /* ---------- wallet (advanced) ---------- */

  @Get('challenge')
  @Public()
  async challenge(@Query('wallet') wallet?: string) {
    if (wallet !== undefined && (typeof wallet !== 'string' || wallet.length > 64)) {
      throw badRequest('WALLET_INVALID', 'La dirección de la billetera no es válida.');
    }
    const c = await this.challenges.create(wallet || undefined);
    return {
      challenge: c.value,
      expiresAt: c.expiresAt.toISOString(),
      _links: { sign: { href: '/auth/login', method: 'POST' } },
    };
  }

  @Post('login')
  @Public()
  @HttpCode(200)
  async login(@Body() dto: LoginDto) {
    let wallet: string;
    try {
      ({ wallet } = await this.loginService.login({
        message: dto?.message,
        signature: dto?.signature,
        publicKey: dto?.publicKey ?? dto?.wallet ?? '',
      }));
    } catch {
      throw new ApiError(401, 'INVALID_SIGNATURE', 'No pudimos verificar tu firma. Probá de nuevo.', {
        _links: { challenge: { href: '/auth/challenge', method: 'GET' } },
      });
    }
    const res = await this.accounts.loginWithWallet(wallet);
    return {
      token: res.session.token,
      tokenType: 'Bearer',
      expiresAt: res.session.expiresAt,
      session: res.session,
      identity: res.identity,
      _links: res._links,
    };
  }

  /* ---------- email + password ---------- */

  @Post('register')
  @Public()
  @HttpCode(201)
  register(@Body() body: Record<string, unknown>) {
    return this.accounts.register(body ?? {});
  }

  @Post('login/password')
  @Public()
  @HttpCode(200)
  loginWithPassword(@Body() body: Record<string, unknown>) {
    return this.accounts.loginWithPassword(body ?? {});
  }

  @Post('password/forgot')
  @Public()
  @HttpCode(204)
  async forgot(@Body() body: { email?: unknown }) {
    await this.accounts.requestPasswordReset(body?.email);
  }

  @Post('password/reset')
  @Public()
  @HttpCode(200)
  reset(@Body() body: Record<string, unknown>) {
    return this.accounts.resetPassword(body ?? {});
  }

  @Get('invite/:token')
  @Public()
  inviteInfo(@Param('token') token: string) {
    return this.accounts.inviteInfo(token);
  }

  @Post('invite/accept')
  @Public()
  @HttpCode(200)
  acceptInvite(@Body() body: Record<string, unknown>) {
    return this.accounts.acceptInvite(body ?? {});
  }

  /** Tokens are stateless; the client drops its token. Kept for the HATEOAS `logout` link. */
  @Post('logout')
  @HttpCode(204)
  logout() {}
}
