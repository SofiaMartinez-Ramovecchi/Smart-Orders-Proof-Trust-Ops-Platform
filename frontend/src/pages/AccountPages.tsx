import { useEffect, useState, type FormEvent } from 'react';
import { Copy, KeyRound, Loader2, ShieldCheck, UserPlus, UserRound, Users, UserX } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import type { Member, Role } from '@/domain/types';
import { ROLE_DESCRIPTION, ROLE_LABEL } from '@/domain/copy';
import { isEmail, passwordProblem } from '@/lib/password';
import { useToast } from '@/components/Toast';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PasswordField } from './AuthPages';
import { PLANS, SELF_SERVE, type Plan } from '@/lib/pricing';

/** Role availability for the company's plan: null when included, else the plan that adds it. */
function roleGate(plan: Plan | null, r: Role): Plan | null {
  if (!plan || r === 'customer' || (plan.staffRoles as Role[]).includes(r)) return null;
  return SELF_SERVE.find((p) => (p.staffRoles as Role[]).includes(r)) ?? null;
}

/* =========================== Mi perfil =========================== */

export function ProfilePage() {
  const { session, gateway, setIdentity, setSession } = useAuth();
  const toast = useToast();
  const id = session!.identity;
  const [name, setName] = useState(id.name);
  const [email, setEmail] = useState(id.email ?? '');
  const [saving, setSaving] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [pwErr, setPwErr] = useState<Record<string, string>>({});
  const [pwBusy, setPwBusy] = useState(false);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return toast('error', 'El nombre no puede quedar vacío.');
    if (!isEmail(email)) return toast('error', 'Revisá el email.');
    setSaving(true);
    try {
      setIdentity(await gateway.updateProfile(session!.token, { name, email }));
      toast('ok', 'Listo, guardamos tus datos.');
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'No pudimos guardar.');
    } finally {
      setSaving(false);
    }
  };

  const savePassword = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!current) er.current = 'Escribí tu contraseña actual.';
    const p = passwordProblem(next);
    if (p) er.next = p;
    if (next !== repeat) er.repeat = 'Las dos contraseñas nuevas no son iguales.';
    setPwErr(er);
    if (Object.keys(er).length) return;
    setPwBusy(true);
    try {
      setSession(await gateway.changePassword(session!.token, { current, next }));
      setCurrent('');
      setNext('');
      setRepeat('');
      toast('ok', 'Cambiaste tu contraseña. Cerramos tu sesión en los otros dispositivos.');
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'No pudimos cambiar la contraseña.');
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <main className="container page page--narrow">
      <h1 className="page__title">Mi perfil</h1>

      <form className="card form" onSubmit={saveProfile}>
        <h2 className="card__title">
          <UserRound size={24} aria-hidden /> Mis datos
        </h2>
        <div className="field">
          <label htmlFor="p-name">Nombre</label>
          <input id="p-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </div>
        <div className="field">
          <label htmlFor="p-email">Email</label>
          <input id="p-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </div>
        {id.organization && (
          <p className="muted">
            Empresa: <strong>{id.organization.name}</strong>
          </p>
        )}
        <button className="btn btn--primary btn--lg" disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </form>

      <section className="card">
        <h2 className="card__title">
          <ShieldCheck size={24} aria-hidden /> Mis permisos
        </h2>
        <ul className="perm-list">
          {id.roles.map((r) => (
            <li key={r}>
              <strong>{ROLE_LABEL[r]}:</strong> {ROLE_DESCRIPTION[r]}
            </li>
          ))}
        </ul>
        <p className="muted">Los permisos los cambia quien administra tu empresa, desde «Equipo».</p>
      </section>

      {id.type === 'wallet' ? (
        <section className="card">
          <h2 className="card__title">
            <KeyRound size={24} aria-hidden /> Contraseña
          </h2>
          <p className="muted">Las personas de ejemplo de la demo no tienen contraseña. Creá tu propia cuenta para probar el cambio de contraseña.</p>
        </section>
      ) : (
      <form className="card form" onSubmit={savePassword} noValidate>
        <h2 className="card__title">
          <KeyRound size={24} aria-hidden /> Cambiar la contraseña
        </h2>
        <PasswordField id="pw-current" label="Contraseña actual" value={current} onChange={setCurrent} autoComplete="current-password" error={pwErr.current} />
        <PasswordField id="pw-next" label="Contraseña nueva" value={next} onChange={setNext} autoComplete="new-password" showStrength error={pwErr.next} />
        <PasswordField id="pw-repeat" label="Repetí la contraseña nueva" value={repeat} onChange={setRepeat} autoComplete="new-password" error={pwErr.repeat} />
        <button className="btn btn--primary btn--lg" disabled={pwBusy}>
          {pwBusy ? 'Cambiando…' : 'Cambiar contraseña'}
        </button>
      </form>
      )}
    </main>
  );
}

/* =========================== Equipo =========================== */

const ASSIGNABLE: Role[] = ['customer', 'finance', 'logistics', 'manager', 'admin', 'legal'];
const STATUS: Record<Member['status'], string> = { active: 'Activo', invited: 'Invitación enviada', disabled: 'Sin acceso' };

export function TeamPage() {
  const { session, gateway } = useAuth();
  const toast = useToast();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [editing, setEditing] = useState<Member | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [removing, setRemoving] = useState<Member | null>(null);
  const [busy, setBusy] = useState(false);
  const [inv, setInv] = useState({ name: '', email: '', role: 'finance' as Role });
  const [lastInvite, setLastInvite] = useState<Member | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);

  const load = () => gateway.members(session!.token).then(setMembers, (e) => toast('error', e.message));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void load(), []);
  useEffect(() => {
    gateway.subscription(session!.token).then(
      (sub) => {
        const p = PLANS.find((x) => x.id === sub.planId) ?? null;
        setPlan(p);
        if (p && roleGate(p, 'finance')) setInv((i) => ({ ...i, role: p.staffRoles[0] ?? 'customer' }));
      },
      () => setPlan(null),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const invite = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const m = await gateway.invite(session!.token, inv);
      setLastInvite(m);
      setInv({ name: '', email: '', role: roleGate(plan, 'finance') ? (plan?.staffRoles[0] ?? 'customer') : 'finance' });
      await load();
      toast('ok', `Invitamos a ${m.name}.`);
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'No pudimos invitar.');
    } finally {
      setBusy(false);
    }
  };

  const saveRoles = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      await gateway.updateMember(session!.token, editing.id, { roles });
      toast('ok', `Guardamos los permisos de ${editing.name}.`);
      setEditing(null);
      await load();
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'No pudimos guardar.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await gateway.removeMember(session!.token, removing.id);
      toast('ok', `${removing.name} ya no puede entrar.`);
      setRemoving(null);
      await load();
    } catch (err) {
      toast('error', err instanceof Error ? err.message : 'No pudimos quitar el acceso.');
    } finally {
      setBusy(false);
    }
  };

  const inviteLink = lastInvite?.inviteUrl ? `${location.origin}${location.pathname}${lastInvite.inviteUrl}` : '';

  return (
    <main className="container page">
      <h1 className="page__title">Equipo</h1>
      <p className="lead">Solo entran las personas que invitás. Vos decidís qué puede hacer cada una.</p>

      <form className="card form invite" onSubmit={invite}>
        <h2 className="card__title">
          <UserPlus size={24} aria-hidden /> Invitar a una persona
        </h2>
        <div className="invite__grid">
          <div className="field">
            <label htmlFor="i-name">Nombre</label>
            <input id="i-name" value={inv.name} onChange={(e) => setInv({ ...inv, name: e.target.value })} required />
          </div>
          <div className="field">
            <label htmlFor="i-email">Email</label>
            <input id="i-email" type="email" value={inv.email} onChange={(e) => setInv({ ...inv, email: e.target.value })} required />
          </div>
          <div className="field">
            <label htmlFor="i-role">¿Qué va a hacer?</label>
            <select id="i-role" value={inv.role} onChange={(e) => setInv({ ...inv, role: e.target.value as Role })}>
              {ASSIGNABLE.map((r) => {
                const up = roleGate(plan, r);
                return (
                  <option key={r} value={r} disabled={!!up}>
                    {ROLE_LABEL[r]} — {up ? `desde el plan ${up.name}` : ROLE_DESCRIPTION[r]}
                  </option>
                );
              })}
            </select>
            {plan && (
              <p className="field__hint">
                Tu plan {plan.name} incluye {plan.users === 'ilimitados' ? 'personas ilimitadas' : plan.users === 1 ? '1 persona' : `${plan.users} personas`}. Los clientes
                siempre son gratis.
              </p>
            )}
          </div>
        </div>
        <button className="btn btn--primary btn--lg" disabled={busy}>
          Enviar invitación
        </button>
        {lastInvite && inviteLink && (
          <div className="alert alert--info invite__link" role="status">
            <p>
              {gateway.mode === 'demo'
                ? `En modo de prueba no mandamos mails. Pasale este enlace a ${lastInvite.name} (vence en 7 días y sirve una sola vez):`
                : `Le mandamos un mail a ${lastInvite.email}. También podés pasarle este enlace (vence en 7 días):`}
            </p>
            <code>{inviteLink}</code>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => navigator.clipboard?.writeText(inviteLink).then(() => toast('ok', 'Enlace copiado.'))}
            >
              <Copy size={18} aria-hidden /> Copiar enlace
            </button>
          </div>
        )}
      </form>

      <section className="card">
        <h2 className="card__title">
          <Users size={24} aria-hidden /> Personas con acceso
        </h2>
        {!members ? (
          <p className="loading">
            <Loader2 className="spin" aria-hidden /> Cargando…
          </p>
        ) : (
          <ul className="members">
            {members.map((m) => (
              <li key={m.id} className={`member ${m.status === 'disabled' ? 'is-disabled' : ''}`}>
                <div className="member__who">
                  <strong>
                    {m.name} {m.id === session!.identity.id && <span className="muted">(vos)</span>}
                  </strong>
                  <span className="muted">{m.email}</span>
                </div>
                <div className="member__roles">
                  {m.roles.map((r) => (
                    <span key={r} className="pill pill--role">
                      {ROLE_LABEL[r]}
                    </span>
                  ))}
                </div>
                <span className={`member__status member__status--${m.status}`}>{STATUS[m.status]}</span>
                {m.status !== 'disabled' && (
                  <div className="member__actions">
                    <button
                      className="btn btn--ghost"
                      onClick={() => {
                        setEditing(m);
                        setRoles(m.roles.filter((r) => ASSIGNABLE.includes(r)));
                      }}
                    >
                      Permisos
                    </button>
                    {m.id !== session!.identity.id && (
                      <button className="btn btn--ghost btn--danger" onClick={() => setRemoving(m)}>
                        <UserX size={18} aria-hidden /> Quitar acceso
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={!!editing}
        title={`Permisos de ${editing?.name ?? ''}`}
        confirmLabel="Guardar permisos"
        busy={busy}
        onConfirm={saveRoles}
        onCancel={() => setEditing(null)}
      >
        <fieldset className="roles-pick">
          <legend className="sr-only">Permisos</legend>
          {ASSIGNABLE.map((r) => {
            const up = editing?.roles.includes(r) ? null : roleGate(plan, r);
            return (
              <label key={r} className="check">
                <input
                  type="checkbox"
                  checked={roles.includes(r)}
                  disabled={!!up}
                  onChange={(e) => setRoles((rs) => (e.target.checked ? [...rs, r] : rs.filter((x) => x !== r)))}
                />
                <span>
                  <strong>{ROLE_LABEL[r]}</strong> — {up ? <em>desde el plan {up.name}</em> : ROLE_DESCRIPTION[r]}
                </span>
              </label>
            );
          })}
        </fieldset>
        <p className="muted">Los cambios se aplican al instante: la persona vuelve a ingresar con sus nuevos permisos.</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={!!removing}
        title={`¿Quitarle el acceso a ${removing?.name ?? ''}?`}
        confirmLabel="Sí, quitar acceso"
        busy={busy}
        onConfirm={remove}
        onCancel={() => setRemoving(null)}
      >
        <p>No va a poder entrar más y se cierra su sesión ahora mismo. Los pasos que ya firmó quedan guardados.</p>
      </ConfirmDialog>
    </main>
  );
}
