import { JwtService } from '@/jwt/domain/jwt.service';
import { HmacJwtService } from '@/jwt/infrastructure/hmac-jwt.service';
import { InvalidJwtError } from '@/jwt/domain/jwt.errors';

describe('JwtService (HS256)', () => {
  let jwtService: JwtService;

  beforeEach(() => {
    jwtService = new HmacJwtService('test-secret-of-sufficient-length');
  });
  afterEach(() => jest.restoreAllMocks());

  it('issues a JWT with an expiry', async () => {
    const result = await jwtService.sign({ sub: 'user-1', sv: 0 });
    expect(result.token.split('.')).toHaveLength(3);
    expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('verifies a previously issued token', async () => {
    const signed = await jwtService.sign({ sub: 'user-1', sv: 3 });
    const verified = await jwtService.verify(signed.token);
    expect(verified).toMatchObject({ sub: 'user-1', sv: 3 });
  });

  it('throws InvalidJwtError for invalid token', async () => {
    await expect(jwtService.verify('INVALID_TOKEN')).rejects.toThrow(InvalidJwtError);
  });

  it('rejects a token signed with another secret', async () => {
    const other = new HmacJwtService('another-secret-of-enough-length');
    const signed = await other.sign({ sub: 'user-1', sv: 0 });
    await expect(jwtService.verify(signed.token)).rejects.toThrow(InvalidJwtError);
  });

  it('rejects a tampered payload', async () => {
    const signed = await jwtService.sign({ sub: 'user-1', sv: 0 });
    const [h, , s] = signed.token.split('.');
    const forged = Buffer.from(JSON.stringify({ sub: 'admin', sv: 0, exp: 9999999999 })).toString('base64url');
    await expect(jwtService.verify(`${h}.${forged}.${s}`)).rejects.toThrow(InvalidJwtError);
  });

  it('rejects an expired token', async () => {
    const signed = await jwtService.sign({ sub: 'user-1', sv: 0 });
    jest.spyOn(Date, 'now').mockReturnValue(signed.expiresAt.getTime() + 1000);
    await expect(jwtService.verify(signed.token)).rejects.toThrow(InvalidJwtError);
  });
});
