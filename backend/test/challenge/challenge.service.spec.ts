import { ChallengeService, InvalidChallengeError } from '@/challenge/domain';
import { InMemoryChallengeService } from '@/challenge/infrastructure/inMemory.challenge.service';

describe('ChallengeService', () => {
  let challengeService: ChallengeService;
  beforeEach(() => {
    challengeService = new InMemoryChallengeService();
  });
  afterEach(() => jest.restoreAllMocks());

  it('creates a unique, wallet-bound login challenge', async () => {
    const a = await challengeService.create('WALLET_A');
    const b = await challengeService.create('WALLET_A');

    expect(a.value).toContain('WALLET_A');
    expect(a.value).not.toBe(b.value);
    expect(a.expiresAt).toBeInstanceOf(Date);
    expect(a.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('rejects reused challenge', async () => {
    const challenge = await challengeService.create();
    await challengeService.consume(challenge.value);
    await expect(challengeService.consume(challenge.value)).rejects.toThrow(InvalidChallengeError);
  });

  it('rejects unknown challenge', async () => {
    await expect(challengeService.consume('UNKNOWN_CHALLENGE')).rejects.toThrow(InvalidChallengeError);
  });

  it('rejects expired challenge', async () => {
    const challenge = await challengeService.create();
    jest.spyOn(Date, 'now').mockReturnValue(challenge.expiresAt.getTime() + 1);
    await expect(challengeService.consume(challenge.value)).rejects.toThrow(InvalidChallengeError);
  });

  it('rejects a challenge issued to another wallet', async () => {
    const challenge = await challengeService.create('WALLET_A');
    await expect(challengeService.consume(challenge.value, 'WALLET_B')).rejects.toThrow(InvalidChallengeError);
  });
});
