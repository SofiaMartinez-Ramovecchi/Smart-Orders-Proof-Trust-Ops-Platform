import { ScryptPasswordHasher } from '@/accounts/infrastructure/scrypt.password-hasher';
import { passwordProblem } from '@/accounts/domain';

describe('Passwords', () => {
  const hasher = new ScryptPasswordHasher();

  it('hashes with a random salt and verifies', async () => {
    const a = await hasher.hash('correcta-123');
    const b = await hasher.hash('correcta-123');
    expect(a).not.toBe(b);
    expect(a).not.toContain('correcta-123');
    expect(await hasher.verify('correcta-123', a)).toBe(true);
    expect(await hasher.verify('incorrecta-123', a)).toBe(false);
    expect(await hasher.verify('x', 'garbage')).toBe(false);
  });

  it('enforces the password policy (≥ 10, letters and numbers)', () => {
    expect(passwordProblem('corta1')).toMatch(/10 caracteres/);
    expect(passwordProblem('sololetrasaqui')).toMatch(/letras y números/);
    expect(passwordProblem('12345678901')).toMatch(/letras y números/);
    expect(passwordProblem('buena-clave-2026')).toBeNull();
  });
});
