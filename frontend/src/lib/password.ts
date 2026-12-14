/** Shared password policy (the backend enforces the same rule). */
export const PASSWORD_MIN = 10;

export function passwordProblem(pw: string): string | null {
  if (pw.length < PASSWORD_MIN) return `Tiene que tener al menos ${PASSWORD_MIN} caracteres.`;
  if (!/[A-Za-zÁÉÍÓÚáéíóúÑñ]/.test(pw) || !/\d/.test(pw)) return 'Tiene que tener letras y números.';
  return null;
}

/** 0..4 for the strength bar. */
export function passwordStrength(pw: string) {
  let s = 0;
  if (pw.length >= PASSWORD_MIN) s++;
  if (pw.length >= 14) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}

export const isEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());
