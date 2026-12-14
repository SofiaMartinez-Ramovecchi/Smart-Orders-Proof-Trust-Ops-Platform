import { Challenge } from '@/challenge/domain/challenge.types';

export interface ChallengeService {
  /** Issues a single-use message to sign. When `wallet` is given, only that wallet may consume it. */
  create(wallet?: string): Promise<Challenge>;
  consume(challenge: string, wallet?: string): Promise<void>;
}
