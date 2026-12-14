import nacl from 'tweetnacl';
import { base58 } from '@/common/base58';
import { SolanaSignatureService } from '@/signature/infrastructure/solana-signature.service';
import { SignatureService, InvalidSignatureError } from '@/signature/domain';

describe('SignatureService (ed25519)', () => {
  let service: SignatureService;
  const keys = nacl.sign.keyPair();
  const publicKey = base58.encode(keys.publicKey);
  const sign = (msg: string, secret = keys.secretKey) =>
    base58.encode(nacl.sign.detached(new TextEncoder().encode(msg), secret));

  beforeEach(() => {
    service = new SolanaSignatureService();
  });

  it('verifies a valid wallet signature', async () => {
    const result = await service.verify({ message: 'login-challenge', publicKey, signature: sign('login-challenge') });
    expect(result.valid).toBe(true);
    expect(result.signer).toBe(publicKey);
    expect(result.messageHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('rejects a signature over a different message', async () => {
    await expect(
      service.verify({ message: 'login-challenge', publicKey, signature: sign('tampered') }),
    ).rejects.toThrow(InvalidSignatureError);
  });

  it('rejects a signature from another key', async () => {
    const other = nacl.sign.keyPair();
    await expect(
      service.verify({ message: 'm', publicKey, signature: sign('m', other.secretKey) }),
    ).rejects.toThrow(InvalidSignatureError);
  });

  it('rejects malformed input', async () => {
    await expect(
      service.verify({ message: 'm', publicKey: 'not-base58-0OIl', signature: 'INVALID_SIGNATURE' }),
    ).rejects.toThrow(InvalidSignatureError);
  });
});
