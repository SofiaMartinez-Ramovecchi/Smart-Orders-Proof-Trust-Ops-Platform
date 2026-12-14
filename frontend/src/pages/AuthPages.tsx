import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, Eye, EyeOff, Loader2, ShoppingBag, Wallet, Truck, BarChart3, Settings, Building2, CheckCircle2, Info, Scale } from 'lucide-react';
import { takeLogoutNotice, useAuth } from '@/hooks/useAuth';
import { hashQuery } from '@/hooks/useRoute';
import { DEMO_PERSONAS, DemoGateway } from '@/api/demo.gateway';
import { DemoWallet } from '@/wallet/demo.wallet';
import { PhantomWallet } from '@/wallet/phantom.wallet';
import { ROLE_DESCRIPTION, ROLE_LABEL } from '@/domain/copy';
import type { Role } from '@/domain/types';
import { PLANS } from '@/lib/pricing';
import { isEmail, passwordProblem, passwordStrength, PASSWORD_MIN } from '@/lib/password';

/* ---------------- shared bits ---------------- */

function AuthCard({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <main className="container auth">
      <section className="card auth__card">
        <h1 className="page__title">{title}</h1>
        {subtitle && <p className="lead">{subtitle}</p>}
        {children}
      </section>
    </main>
  );
}

function ErrorBox({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <div className="alert alert--error" role="alert">
      <AlertTriangle size={24} aria-hidden /> {text}
    </div>
  );
}

export function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  showStrength,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange(v: string): void;
  autoComplete: string;
  showStrength?: boolean;
  error?: string;
}) {
  const [show, setShow] = useState(false);
  const s = passwordStrength(value);
  const words = ['Muy débil', 'Débil', 'Aceptable', 'Buena', 'Muy buena'];
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {showStrength && (
        <p className="field__hint" id={`${id}-hint`}>
          Al menos {PASSWORD_MIN} caracteres, con letras y números.
        </p>
      )}
      <div className="pw">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          value={value}
          autoComplete={autoComplete}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!error}
          aria-describedby={showStrength ? `${id}-hint` : undefined}
        />
        <button type="button" className="pw__toggle" onClick={() => setShow((v) => !v)} aria-pressed={show}>
          {show ? <EyeOff size={22} aria-hidden /> : <Eye size={22} aria-hidden />}
          {show ? 'Ocultar' : 'Mostrar'}
        </button>
      </div>
      {showStrength && value && (
        <div className="strength" aria-live="polite">
          <div className="strength__bar">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className={i < s ? `is-on s${s}` : ''} />
            ))}
          </div>
          <span>{words[s]}</span>
        </div>
      )}
      {error && <p className="field__error">{error}</p>}
    </div>
  );
}

/* ---------------- sign in ---------------- */

export function SignInPage() {
  const { loginWithPassword, loginWithWallet, step, error, clearError, gateway } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [notice] = useState(takeLogoutNotice);
  const busy = step !== 'idle';
  const phantom = new PhantomWallet();

  useEffect(() => clearError, [clearError]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    loginWithPassword(email, password);
  };

  return (
    <AuthCard title="Ingresar" subtitle="Con el email y la contraseña de tu cuenta.">
      {notice && (
        <div className="alert alert--info" role="status">
          <Info size={22} aria-hidden /> {notice}
        </div>
      )}
      <ErrorBox text={error} />
      <form className="form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </div>
        <PasswordField id="password" label="Contraseña" value={password} onChange={setPassword} autoComplete="current-password" />
        <button className="btn btn--primary btn--xl btn--block" disabled={busy || !email || !password}>
          {busy ? (
            <>
              <Loader2 className="spin" aria-hidden /> Ingresando…
            </>
          ) : (
            'Ingresar'
          )}
        </button>
      </form>
      <p className="auth__links">
        <a href="#/recuperar">Me olvidé la contraseña</a>
        <span>
          ¿No tenés cuenta? <a href="#/registro">Creá una gratis</a>
        </span>
      </p>
      {gateway.mode === 'demo' ? (
        <p className="auth__demo">
          ¿Solo querés mirar? <a href="#/demo">Entrá a la demo sin registrarte</a>.
        </p>
      ) : (
        <details className="auth__advanced">
          <summary>Acceso avanzado con billetera</summary>
          <p className="muted">Si tu empresa usa billeteras propias (Phantom), podés firmar para entrar.</p>
          {phantom.isAvailable() ? (
            <button className="btn btn--ghost btn--lg" disabled={busy} onClick={() => loginWithWallet(phantom)}>
              <Wallet size={22} aria-hidden /> Entrar con Phantom
            </button>
          ) : (
            <p className="muted">No encontramos Phantom en este navegador.</p>
          )}
        </details>
      )}
    </AuthCard>
  );
}

/* ---------------- demo personas ---------------- */

const ROLE_ICON: Record<Role, typeof ShoppingBag> = {
  customer: ShoppingBag,
  finance: Wallet,
  logistics: Truck,
  manager: BarChart3,
  admin: Settings,
  legal: Scale,
  owner: Building2,
};

export function DemoPage() {
  const { loginWithWallet, step, error, gateway } = useAuth();
  const busy = step !== 'idle';
  if (!(gateway instanceof DemoGateway)) {
    return (
      <AuthCard title="Demo" subtitle="La demo está disponible solo en modo de prueba.">
        <a className="btn btn--primary btn--lg" href="#/ingresar">
          Ingresar
        </a>
      </AuthCard>
    );
  }
  return (
    <main className="container page">
      <h1 className="page__title">Probá la demo</h1>
      <p className="lead">Elegí quién querés ser. Son personas de ejemplo con datos de ejemplo: podés tocar todo.</p>
      <ErrorBox text={error} />
      {busy && (
        <p className="loading">
          <Loader2 className="spin" aria-hidden /> Entrando…
        </p>
      )}
      <div className="persona-grid">
        {DEMO_PERSONAS.map((p) => {
          const Icon = ROLE_ICON[p.role];
          return (
            <button key={p.wallet} className="persona" disabled={busy} onClick={() => loginWithWallet(new DemoWallet(p.wallet))}>
              <span className="persona__icon" aria-hidden>
                <Icon size={36} />
              </span>
              <span className="persona__role">{ROLE_LABEL[p.role]}</span>
              <span className="persona__name">{p.name}</span>
              <span className="persona__desc">{ROLE_DESCRIPTION[p.role]}</span>
            </button>
          );
        })}
      </div>
      <p className="muted center">
        ¿Querés probar con tu empresa? <a href="#/registro">Creá tu cuenta gratis</a>: incluye pedidos de ejemplo para empezar.
      </p>
    </main>
  );
}

/* ---------------- sign up ---------------- */

export function SignUpPage() {
  const { register, step, error, clearError } = useAuth();
  const plan = PLANS.find((p) => p.id === hashQuery().get('plan') && p.id !== 'empresa') ?? PLANS.find((p) => p.highlighted)!;
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accept, setAccept] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const busy = step !== 'idle';

  useEffect(() => clearError, [clearError]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!name.trim()) er.name = 'Escribí tu nombre.';
    if (!company.trim()) er.company = 'Escribí el nombre de tu empresa o comercio.';
    if (!isEmail(email)) er.email = 'Revisá el email: tiene que ser como nombre@empresa.com';
    const pw = passwordProblem(password);
    if (pw) er.password = pw;
    if (!accept) er.accept = 'Para crear la cuenta tenés que aceptar los términos.';
    setErrors(er);
    if (Object.keys(er).length) return;
    register({ name, company, email, password, plan: plan.id });
  };

  return (
    <AuthCard
      title="Creá tu cuenta"
      subtitle={
        <>
          14 días gratis del plan <strong>{plan.name}</strong>. Sin tarjeta.
        </>
      }
    >
      <ErrorBox text={error} />
      <form className="form" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="name">Tu nombre</label>
          <input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} autoFocus />
          {errors.name && <p className="field__error">{errors.name}</p>}
        </div>
        <div className="field">
          <label htmlFor="company">Nombre de tu empresa o comercio</label>
          <input id="company" autoComplete="organization" value={company} onChange={(e) => setCompany(e.target.value)} aria-invalid={!!errors.company} />
          {errors.company && <p className="field__error">{errors.company}</p>}
        </div>
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.email} />
          {errors.email && <p className="field__error">{errors.email}</p>}
        </div>
        <PasswordField id="password" label="Elegí una contraseña" value={password} onChange={setPassword} autoComplete="new-password" showStrength error={errors.password} />
        <label className="check">
          <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} aria-invalid={!!errors.accept} />
          <span>
            Leí y acepto los{' '}
            <a href="#/legal/terminos" target="_blank" rel="noreferrer">
              términos y condiciones
            </a>{' '}
            y la{' '}
            <a href="#/legal/privacidad" target="_blank" rel="noreferrer">
              política de privacidad
            </a>
            .
          </span>
        </label>
        {errors.accept && <p className="field__error">{errors.accept}</p>}
        <button className="btn btn--primary btn--xl btn--block" disabled={busy}>
          {busy ? (
            <>
              <Loader2 className="spin" aria-hidden /> Creando tu cuenta…
            </>
          ) : (
            'Crear mi cuenta'
          )}
        </button>
      </form>
      <p className="auth__links">
        <span>
          ¿Ya tenés cuenta? <a href="#/ingresar">Ingresá</a>
        </span>
      </p>
    </AuthCard>
  );
}

/* ---------------- forgot password ---------------- */

export function ForgotPasswordPage() {
  const { gateway } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    await gateway.requestPasswordReset(email).catch(() => undefined);
    setBusy(false);
    setSent(true);
  };

  return (
    <AuthCard title="Recuperar la contraseña" subtitle="Te mandamos un enlace para elegir una nueva.">
      {sent ? (
        <div className="alert alert--info" role="status">
          <CheckCircle2 size={24} aria-hidden /> Si ese email tiene una cuenta, en unos minutos te llega el enlace. Revisá también la carpeta de spam.
          {gateway.mode === 'demo' && ' (En modo de prueba no se envían mails.)'}
        </div>
      ) : (
        <form className="form" onSubmit={submit}>
          <div className="field">
            <label htmlFor="email">Tu email</label>
            <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </div>
          <button className="btn btn--primary btn--xl btn--block" disabled={busy || !isEmail(email)}>
            {busy ? 'Enviando…' : 'Enviarme el enlace'}
          </button>
        </form>
      )}
      <p className="auth__links">
        <a href="#/ingresar">Volver a ingresar</a>
      </p>
    </AuthCard>
  );
}

/* ---------------- accept invitation ---------------- */

export function InvitePage() {
  const { acceptInvite, step, error, gateway } = useAuth();
  const token = hashQuery().get('token') ?? '';
  const info = gateway instanceof DemoGateway ? gateway.inviteInfo(token) : null;
  const [name, setName] = useState(info?.name ?? '');
  const [password, setPassword] = useState('');
  const [pwError, setPwError] = useState<string>();
  const busy = step !== 'idle';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const p = passwordProblem(password);
    setPwError(p ?? undefined);
    if (!p) acceptInvite({ token, password, name });
  };

  if (!token || (gateway instanceof DemoGateway && !info)) {
    return (
      <AuthCard title="Invitación no válida" subtitle="Esta invitación ya se usó o venció. Pedile una nueva a quien administra tu empresa.">
        <a className="btn btn--primary btn--lg" href="#/ingresar">
          Ir a ingresar
        </a>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Te invitaron a Smart Orders"
      subtitle={info ? <>Vas a entrar a <strong>{info.organization}</strong> con el email {info.email}.</> : 'Elegí tu contraseña para entrar.'}
    >
      <ErrorBox text={error} />
      <form className="form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="name">Tu nombre</label>
          <input id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </div>
        <PasswordField id="password" label="Elegí una contraseña" value={password} onChange={setPassword} autoComplete="new-password" showStrength error={pwError} />
        <button className="btn btn--primary btn--xl btn--block" disabled={busy}>
          {busy ? 'Entrando…' : 'Aceptar y entrar'}
        </button>
      </form>
    </AuthCard>
  );
}
