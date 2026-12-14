import { createHash } from 'node:crypto';
import nacl from 'tweetnacl';
import { base58 } from '@/common/base58';
import { InvalidSignatureError, SignatureService, VerifiedSignature, VerifySignatureInput } from '@/signature/domain';

/** Real ed25519 verification of a Phantom `signMessage` (utf8 message, base58 key + signature). */
export class SolanaSignatureService implements SignatureService {
  async verify(input: VerifySignatureInput): Promise<VerifiedSignature> {
    let publicKey: Uint8Array;
    let signature: Uint8Array;
    try {
      publicKey = base58.decode(input.publicKey ?? '');
      signature = base58.decode(input.signature ?? '');
    } catch {
      throw new InvalidSignatureError();
    }
    if (publicKey.length !== 32 || signature.length !== 64 || typeof input.message !== 'string') {
      throw new InvalidSignatureError();
    }
    const message = new TextEncoder().encode(input.message);
    if (!nacl.sign.detached.verify(message, signature, publicKey)) {
      throw new InvalidSignatureError();
    }
    return {
      valid: true,
      signer: input.publicKey,
      messageHash: createHash('sha256').update(input.message).digest('hex'),
    };
  }
}
