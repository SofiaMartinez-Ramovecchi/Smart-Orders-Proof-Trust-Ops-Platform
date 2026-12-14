import { randomBytes } from 'node:crypto';
import { base58 } from '@/common/base58';
import type { BlockchainPort } from '@/orders/domain';

/** Phase 2 stand-in: returns a signature-shaped proof id without touching any network. */
export class InMemoryBlockchainAdapter implements BlockchainPort {
  async recordTransition() {
    return base58.encode(randomBytes(64));
  }
}
