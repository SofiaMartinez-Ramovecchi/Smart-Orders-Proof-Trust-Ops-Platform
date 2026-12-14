import nacl from 'tweetnacl';
import { base58 } from '@/common/base58';
import { LoginService } from '@/auth/domain';
import { SolanaSignatureService } from '@/signature/infrastructure/solana-signature.service';
import { InMemoryChallengeService } from '@/challenge/infrastructure/inMemory.challenge.service';

describe('LoginService – integration (real ed25519)', () => {
  let loginService: LoginService;
  let challengeService: InMemoryChallengeService;
  const keys = nacl.sign.keyPair();
  const publicKey = base58.encode(keys.publicKey);
  const sign = (msg: string) => base58.encode(nacl.sign.detached(new TextEncoder().encode(msg), keys.secretKey));

  beforeEach(() => {
    challengeService = new InMemoryChallengeService();
    loginService = new LoginService(new SolanaSignatureService(), challengeService);
  });

  it('logs in successfully with valid signature and challenge', async () => {
    const challenge = await challengeService.create(publicKey);
    const result = await loginService.login({ message: challenge.value, publicKey, signature: sign(challenge.value) });
    expect(result.wallet).toBe(publicKey);
  });

  it('rejects login with invalid signature', async () => {
    const challenge = await challengeService.create(publicKey);
    await expect(loginService.login({ message: challenge.value, publicKey, signature: sign('other') })).rejects.toThrow();
  });

  it('rejects reused challenge (replay attack)', async () => {
    const challenge = await challengeService.create(publicKey);
    const input = { message: challenge.value, publicKey, signature: sign(challenge.value) };
    await loginService.login(input);
    await expect(loginService.login(input)).rejects.toThrow();
  });

  it('rejects a challenge issued to another wallet', async () => {
    const challenge = await challengeService.create('SomeOtherWallet1111111111111111111111111111');
    await expect(
      loginService.login({ message: challenge.value, publicKey, signature: sign(challenge.value) }),
    ).rejects.toThrow();
  });
});
