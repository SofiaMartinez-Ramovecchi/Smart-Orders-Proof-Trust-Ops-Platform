import { Inject, Injectable } from '@nestjs/common';

import type { SignatureService as SignatureServicePort } from '@/signature/domain';
import type { ChallengeService as ChallengeServicePort } from '@/challenge/domain';
import { VerifySignatureInput, SIGNATURE_SERVICE } from '@/signature/domain';
import { CHALLENGE_SERVICE } from '@/challenge/domain';

export type VerifiedLogin = { wallet: string };

/**
 * Wallet login: proves control of a wallet (challenge → signature).
 * It answers only «does this request prove control of this wallet?»;
 * sessions are issued by the accounts context.
 */
@Injectable()
export class LoginService {
  constructor(
    @Inject(SIGNATURE_SERVICE)
    private readonly signatureService: SignatureServicePort,

    @Inject(CHALLENGE_SERVICE)
    private readonly challengeService: ChallengeServicePort,
  ) {}

  async login(input: VerifySignatureInput): Promise<VerifiedLogin> {
    const verified = await this.signatureService.verify(input);

    if (!verified.valid) {
      throw new Error('Invalid signature');
    }

    await this.challengeService.consume(input.message, verified.signer);

    return { wallet: verified.signer };
  }
}
