import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Gateway } from '@/api/gateway';
import type { Identity, RegisterInput, Role, Session } from '@/domain/types';
import type { WalletAdapter } from '@/wallet/wallet';

type LoginStep = 'idle' | 'connecting' | 'signing' | 'verifying';

type AuthValue = {
  session: Session | null;
  /** Primary role, used only for wording. Permissions come from links. */
  role: Role | null;
  step: LoginStep;
  error: string | null;
  clearError(): void;
  loginWithWallet(wallet: WalletAdapter): Promise<boolean>;
  loginWithPassword(email: string, password: string): Promise<boolean>;
  register(input: RegisterInput): Promise<boolean>;
  acceptInvite(input: { token: string; password: string; name?: string }): Promise<boolean>;
  /** Replace the session (e.g. after a password change) or just the identity. */
  setSession(s: Session): void;
  setIdentity(i: Identity): void;
  logout(reason?: string): void;
  gateway: Gateway;
};

const AuthContext = createContext<AuthValue | null>(null);
const KEY = 'smart-orders-session';
const NOTICE = 'smart-orders-logout-notice';

const ROLE_ORDER: Role[] = ['owner', 'admin', 'manager', 'legal', 'finance', 'logistics', 'customer'];

export function primaryRole(roles: Role[]): Role | null {
  return ROLE_ORDER.find((r) => roles.includes(r)) ?? null;
}

function readSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    const s = raw ? (JSON.parse(raw) as Session) : null;
    if (s?.expiresAt && new Date(s.expiresAt).getTime() < Date.now()) return null;
    return s;
  } catch {
    return null;
  }
}

/** Notice shown once on the sign-in screen (e.g. "your session expired"). */
export function takeLogoutNotice() {
  const n = sessionStorage.getItem(NOTICE);
  sessionStorage.removeItem(NOTICE);
  return n;
}

export function AuthProvider({ gateway, children }: { gateway: Gateway; children: ReactNode }) {
  const [session, setSessionState] = useState<Session | null>(readSession);
  const [step, setStep] = useState<LoginStep>('idle');
  const [error, setError] = useState<string | null>(null);
  // Stable, so pages can clear the error on unmount without wiping it on every render.
  const clearError = useCallback(() => setError(null), []);

  useEffect(() => {
    if (session) sessionStorage.setItem(KEY, JSON.stringify(session));
    else sessionStorage.removeItem(KEY);
  }, [session]);

  const logout = useCallback((reason?: string) => {
    if (reason) sessionStorage.setItem(NOTICE, reason);
    setSessionState(null);
    location.hash = reason ? '#/ingresar' : '#/';
  }, []);

  // Sign out exactly when the session expires.
  useEffect(() => {
    if (!session?.expiresAt) return;
    const ms = new Date(session.expiresAt).getTime() - Date.now();
    const t = setTimeout(() => logout('Por seguridad cerramos tu sesión. Volvé a ingresar.'), Math.max(0, ms));
    return () => clearTimeout(t);
  }, [session, logout]);

  // Re-check permissions on return to the tab (revoked access takes effect).
  useEffect(() => {
    if (!session) return;
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      gateway.me(session.token).then(
        (identity) => setSessionState((s) => (s ? { ...s, identity } : s)),
        () => logout('Tu acceso cambió o se cerró la sesión. Volvé a ingresar.'),
      );
    };
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, [session, gateway, logout]);

  const run = useCallback(async (fn: () => Promise<Session>) => {
    setError(null);
    try {
      setStep('verifying');
      setSessionState(await fn());
      location.hash = '#/';
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos completar el ingreso.');
      return false;
    } finally {
      setStep('idle');
    }
  }, []);

  /** Advanced: challenge → sign → verify (docs/technical/auth-architecture-state-before-frontend.md). */
  const loginWithWallet = useCallback(
    async (wallet: WalletAdapter) => {
      setError(null);
      try {
        setStep('connecting');
        const { publicKey } = await wallet.connect();
        const { challenge } = await gateway.requestChallenge(publicKey);
        setStep('signing');
        const signature = await wallet.signMessage(challenge);
        setStep('verifying');
        setSessionState(await gateway.login({ publicKey, message: challenge, signature }));
        location.hash = '#/';
        return true;
      } catch (e) {
        const msg = e instanceof Error ? e.message : '';
        setError(/reject|cancel/i.test(msg) ? 'Cancelaste la firma. Cuando quieras, probá de nuevo.' : msg || 'No pudimos iniciar sesión.');
        return false;
      } finally {
        setStep('idle');
      }
    },
    [gateway],
  );

  const value = useMemo<AuthValue>(
    () => ({
      session,
      role: session ? primaryRole(session.identity.roles) : null,
      step,
      error,
      clearError,
      loginWithWallet,
      loginWithPassword: (email, password) => run(() => gateway.loginWithPassword({ email, password })),
      register: (input) => run(() => gateway.register(input)),
      acceptInvite: (input) => run(() => gateway.acceptInvite(input)),
      setSession: (s) => setSessionState(s),
      setIdentity: (identity) => setSessionState((s) => (s ? { ...s, identity } : s)),
      logout,
      gateway,
    }),
    [session, step, error, loginWithWallet, run, logout, gateway],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
