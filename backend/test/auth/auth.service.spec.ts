import { LoginService } from '@/auth/domain';

describe('LoginService (unit)', () => {
  let signatureService: { verify: jest.Mock };
  let challengeService: { consume: jest.Mock; create: jest.Mock };
  let loginService: LoginService;

  beforeEach(() => {
    signatureService = { verify: jest.fn() };
    challengeService = { consume: jest.fn(), create: jest.fn() };
    loginService = new LoginService(signatureService, challengeService);
  });

  it('throws if signature is invalid', async () => {
    signatureService.verify.mockResolvedValue({ valid: false });
    await expect(loginService.login({ message: 'challenge', publicKey: 'wallet', signature: 'bad' })).rejects.toThrow(
      'Invalid signature',
    );
    expect(challengeService.consume).not.toHaveBeenCalled();
  });

  it('consumes the wallet-bound challenge and returns the verified wallet', async () => {
    signatureService.verify.mockResolvedValue({ valid: true, signer: 'wallet-123' });
    const result = await loginService.login({ message: 'challenge', publicKey: 'wallet-123', signature: 'good' });
    expect(challengeService.consume).toHaveBeenCalledWith('challenge', 'wallet-123');
    expect(result).toEqual({ wallet: 'wallet-123' });
  });

  it('fails if challenge consumption fails', async () => {
    signatureService.verify.mockResolvedValue({ valid: true, signer: 'wallet-123' });
    challengeService.consume.mockRejectedValue(new Error('Challenge already used'));
    await expect(loginService.login({ message: 'challenge', publicKey: 'wallet-123', signature: 'good' })).rejects.toThrow(
      'Challenge already used',
    );
  });
});
