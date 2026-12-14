import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Gateway } from '@/api/gateway';
import type { Role, Session } from '@/domain/types';
import type { WalletAdapter } from '@/wallet/wallet';

type LoginStep = 'idle' | 'connecting' | 'signing' | 'verifying';

type AuthValue = {
  session: Session | null;
  role: Role | null;
  step: LoginStep;
  error: string | null;
  login(wallet: WalletAdapter): Promise<void>;
  logout(): void;
  gateway: Gateway;
};

const AuthContext = createContext<AuthValue | null>(null);
const KEY = 'smart-orders-session';

export function AuthProvider({ gateway, children }: { gateway: Gateway; children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => {
    try {
      const raw = sessionStorage.getItem(KEY);
      const s = raw ? (JSON.parse(raw) as Session) : null;
      if (s?.expiresAt && new Date(s.expiresAt).getTime() < Date.now()) return null;
      return s;
    } catch {
      return null;
    }
  });
  const [step, setStep] = useState<LoginStep>('idle');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session) sessionStorage.setItem(KEY, JSON.stringify(session));
    else sessionStorage.removeItem(KEY);
  }, [session]);

  /** Challenge → sign → verify (docs/technical/auth-architecture-state-before-frontend.md). */
  const login = useCallback(
    async (wallet: WalletAdapter) => {
      setError(null);
      try {
        setStep('connecting');
        const { publicKey } = await wallet.connect();
        const { challenge } = await gateway.requestChallenge(publicKey);
        setStep('signing');
        const signature = await wallet.signMessage(challenge);
        setStep('verifying');
        setSession(await gateway.login({ publicKey, message: challenge, signature }));
      } catch (e) {
        const msg = e instanceof Error ? e.message : '';
        setError(
          /reject|cancel/i.test(msg)
            ? 'Cancelaste la firma. Cuando quieras, probá de nuevo.'
            : msg || 'No pudimos iniciar sesión. Probá de nuevo.',
        );
      } finally {
        setStep('idle');
      }
    },
    [gateway],
  );

  const logout = useCallback(() => {
    setSession(null);
    location.hash = '#/';
  }, []);

  const value = useMemo<AuthValue>(
    () => ({ session, role: session?.identity.roles[0] ?? null, step, error, login, logout, gateway }),
    [session, step, error, login, logout, gateway],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
