import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  CreditCard,
  FileText,
  Loader2,
  Lock,
  Printer,
  ShieldCheck,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { go, hashQuery } from '@/hooks/useRoute';
import { DemoGateway } from '@/api/demo.gateway';
import type { BillingCycle, BillingDetails, CheckoutSession, Invoice, Subscription } from '@/domain/types';
import { ANNUAL_MONTHS_PAID, PLANS, SELF_SERVE, type PlanId } from '@/lib/pricing';
import { GAIN_DEFAULTS, gains, planById, usage, type GainAssumptions } from '@/lib/billing';
import { formatDate } from '@/lib/format';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useToast } from '@/components/Toast';
import { ChartCard } from '@/components/ChartCard';

const usd = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const usd2 = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });

const SERIES_1 = '#257de0';
const SERIES_2 = '#f47230';
const AXIS = { stroke: '#c2c2c2', tick: { fill: '#666666', fontSize: 14 } };

const STATUS_TEXT: Record<Subscription['status'], string> = {
  trial: 'Prueba gratis',
  active: 'Activo',
  past_due: 'Pago pendiente',
  canceled: 'Dado de baja',
};

function useLoad<T>(fn: (token: string) => Promise<T>, deps: unknown[] = []) {
  const { session } = useAuth();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = () => {
    if (!session) return;
    fn(session.token).then(setData, (e) => setError(e.message));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(reload, [session?.token, ...deps]);
  return { data, setData, error, reload };
}

function Meter({ value, label }: { value: number; label: string }) {
  const pct = Math.min(100, Math.round(value * 100));
  const level = value >= 1 ? 'over' : value >= 0.8 ? 'high' : 'ok';
  return (
    <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label}>
      <div className={`meter__fill meter__fill--${level}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/* =========================== Mi plan =========================== */

export function BillingPage() {
  const { session, gateway } = useAuth();
  const toast = useToast();
  const sub = useLoad((t) => gateway.subscription(t));
  const inv = useLoad((t) => gateway.invoices(t));
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [assume, setAssume] = useState<GainAssumptions>(() => {
    try {
      return { ...GAIN_DEFAULTS, ...JSON.parse(localStorage.getItem('gain-assumptions') ?? '{}') };
    } catch {
      return GAIN_DEFAULTS;
    }
  });
  useEffect(() => localStorage.setItem('gain-assumptions', JSON.stringify(assume)), [assume]);

  const s = sub.data;
  const u = useMemo(() => (s ? usage(s) : null), [s]);
  const g = useMemo(() => (s ? gains(s.history, assume) : []), [s, assume]);

  if (sub.error) return <main className="container page"><div className="alert alert--error">{sub.error}</div></main>;
  if (!s || !u) {
    return (
      <main className="container page">
        <p className="loading">
          <Loader2 className="spin" aria-hidden /> Cargando tu plan…
        </p>
      </main>
    );
  }

  const totalSavings = g.reduce((a, m) => a + m.savingsUsd, 0);
  const totalPaid = g.reduce((a, m) => a + m.paidUsd, 0);
  const thisMonth = g[g.length - 1];

  const cancel = async () => {
    setBusy(true);
    try {
      sub.setData(await gateway.cancelSubscription(session!.token));
      toast('ok', 'Listo. Tu baja quedó registrada.');
      setConfirmCancel(false);
    } catch (e) {
      toast('error', e instanceof Error ? e.message : 'No pudimos procesar la baja.');
    } finally {
      setBusy(false);
    }
  };

  const resume = async () => {
    sub.setData(await gateway.resumeSubscription(session!.token));
    toast('ok', 'Listo, tu plan sigue activo.');
  };

  return (
    <main className="container page page--wide">
      <h1 className="page__title">Mi plan</h1>
      <p className="muted">{s.organization.name}</p>

      {s.status === 'trial' && s.trialEndsAt && (
        <div className="alert alert--info" role="status">
          <BadgeCheck size={24} aria-hidden /> Estás probando gratis el plan {u.plan.name}. Te quedan {u.daysLeft} días (hasta el {formatDate(s.trialEndsAt)}).{' '}
          <a href={`#/checkout?plan=${s.planId}`}>Elegir un plan</a>
        </div>
      )}
      {s.status === 'past_due' && (
        <div className="alert alert--error" role="alert">
          <AlertTriangle size={24} aria-hidden /> {s.trialEndsAt ? 'Terminó tu prueba gratis.' : 'No pudimos cobrar tu plan.'} Para seguir usando Smart Orders,{' '}
          <a href={`#/checkout?plan=${s.planId}`}>elegí un plan y pagá</a>.
        </div>
      )}
      {s.cancelAtPeriodEnd && s.status !== 'canceled' && (
        <div className="alert alert--info" role="status">
          Pediste la baja: tu plan sigue funcionando hasta el {formatDate(s.currentPeriodEnd)} y después no se cobra más.{' '}
          <button className="link-btn" onClick={resume}>
            Quiero seguir
          </button>
        </div>
      )}

      <div className="billing-grid">
        <section className="card plan-now">
          <h2 className="card__title">Tu plan</h2>
          <p className="plan-now__name">
            {u.plan.name} <span className={`pill pill--status pill--${s.status}`}>{STATUS_TEXT[s.status]}</span>
          </p>
          <p className="muted">
            {s.cycle === 'annual' ? `${usd.format(u.plan.monthlyUsd * ANNUAL_MONTHS_PAID)} por año` : `${usd.format(u.plan.monthlyUsd)} por mes`} · USD + impuestos
          </p>
          <dl className="facts">
            <dt>{s.status === 'trial' ? 'Fin de la prueba' : 'Próximo cobro'}</dt>
            <dd>{formatDate(s.currentPeriodEnd)}</dd>
            {u.nextChargeUsd !== null && (
              <>
                <dt>Monto estimado</dt>
                <dd>{usd2.format(u.nextChargeUsd)}</dd>
              </>
            )}
            <dt>Medio de pago</dt>
            <dd>
              {s.paymentMethod ? (
                <>
                  <CreditCard size={18} aria-hidden /> {s.paymentMethod.brand} terminada en {s.paymentMethod.last4}
                  {s.paymentMethod.test && <span className="muted"> (de prueba)</span>}
                </>
              ) : (
                'Todavía no cargaste uno'
              )}
            </dd>
          </dl>
          <div className="actions">
            <a className="btn btn--primary btn--lg" href={`#/checkout?plan=${s.planId}`}>
              {s.status === 'active' ? 'Cambiar de plan' : 'Elegir plan y pagar'}
            </a>
          </div>
        </section>

        <section className="card">
          <h2 className="card__title">Cuánto usaste este período</h2>
          <div className="usage">
            <div className="usage__row">
              <span>Pedidos</span>
              <strong>
                {u.used} de {u.included.toLocaleString('es-AR')}
              </strong>
              <span className="usage__pct">{Math.round(u.pct * 100)} %</span>
            </div>
            <Meter value={u.pct} label="Uso de pedidos del plan" />
            <p className="muted">
              A este ritmo vas a llegar a unos <strong>{u.projected}</strong> pedidos ({Math.round(u.projectedPct * 100)} % del plan) al {formatDate(s.currentPeriodEnd)}.
              {u.overageUsd > 0 && <> Los pedidos extra suman unos {usd2.format(u.overageUsd)}.</>}
            </p>
            {u.projectedPct >= 0.9 && u.plan.id !== 'empresa' && (
              <p className="upsell">
                <TrendingUp size={20} aria-hidden /> Te conviene pasar a un plan más grande: el pedido extra sale más caro.{' '}
                <a href="#/checkout">Ver planes</a>
              </p>
            )}
            <div className="usage__row">
              <span>Personas</span>
              <strong>
                {s.usage.users} de {u.plan.users === 'ilimitados' ? 'ilimitadas' : u.plan.users}
              </strong>
              {typeof u.plan.users === 'number' && <span className="usage__pct">{Math.round((s.usage.users / u.plan.users) * 100)} %</span>}
            </div>
            {typeof u.plan.users === 'number' && <Meter value={s.usage.users / u.plan.users} label="Uso de personas del plan" />}
          </div>
          <p className="network-note">
            <ShieldCheck size={20} aria-hidden />
            <span>
              Costo de los sellos de seguridad este período: <strong>{usd2.format(s.networkCostUsd)}</strong>. Ya está incluido en tu plan: lo pagamos nosotros.
            </span>
          </p>
        </section>
      </div>

      <section className="card gains" aria-labelledby="gains-title">
        <h2 id="gains-title" className="card__title">
          <TrendingUp size={24} aria-hidden /> Lo que ganás usando Smart Orders
        </h2>
        {totalSavings === 0 && (
          <p className="muted">Todavía no hay pedidos tuyos para calcularlo. A medida que uses Smart Orders, acá vas a ver cuánto te ahorra cada mes.</p>
        )}
        <div className="tiles">
          <div className="tile">
            <span className="tile__label">Ahorro estimado este mes</span>
            <span className="tile__value good">{usd.format(thisMonth?.savingsUsd ?? 0)}</span>
          </div>
          <div className="tile">
            <span className="tile__label">Ahorro estimado en 6 meses</span>
            <span className="tile__value good">{usd.format(totalSavings)}</span>
          </div>
          <div className="tile">
            <span className="tile__label">Lo que pagaste en 6 meses</span>
            <span className="tile__value">{usd.format(totalPaid)}</span>
          </div>
          <div className="tile">
            <span className="tile__label">Por cada dólar que pagaste</span>
            <span className="tile__value">{totalPaid > 0 ? `${(totalSavings / totalPaid).toFixed(1).replace('.', ',')}×` : '—'}</span>
            <span className="tile__hint">{totalPaid > 0 ? 'volvieron en ahorro' : 'todavía no pagaste'}</span>
          </div>
        </div>

        <ChartCard
          title="Ahorro estimado y pago, mes a mes"
          subtitle="Las dos barras están en dólares, en la misma escala."
          chart={
            <div className="chart" style={{ height: 280 }}>
              <ResponsiveContainer>
                <BarChart data={g} margin={{ top: 8, right: 8, left: 8, bottom: 0 }} barGap={2}>
                  <CartesianGrid vertical={false} stroke="#e7e7e7" />
                  <XAxis dataKey="label" {...AXIS} tickLine={false} />
                  <YAxis {...AXIS} axisLine={false} tickLine={false} width={64} tickFormatter={(v: number) => usd.format(v)} />
                  <Tooltip formatter={(v) => usd.format(Number(v))} cursor={{ fill: 'rgba(37,125,224,0.08)' }} />
                  <Legend wrapperStyle={{ fontSize: 15 }} />
                  <Bar isAnimationActive={false} dataKey="savingsUsd" name="Ahorro estimado" fill={SERIES_1} radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar isAnimationActive={false} dataKey="paidUsd" name="Lo que pagaste" fill={SERIES_2} radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          }
          table={
            <table className="table">
              <thead>
                <tr>
                  <th>Mes</th>
                  <th className="num">Ahorro estimado</th>
                  <th className="num">Pagaste</th>
                  <th className="num">A favor</th>
                </tr>
              </thead>
              <tbody>
                {g.map((m) => (
                  <tr key={m.month}>
                    <td>{m.label}</td>
                    <td className="num">{usd.format(m.savingsUsd)}</td>
                    <td className="num">{usd.format(m.paidUsd)}</td>
                    <td className="num">{usd.format(m.netUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          }
        />

        <details className="assumptions">
          <summary>Ajustar los supuestos del cálculo</summary>
          <p className="muted">
            Es una estimación con tus pedidos reales y estos supuestos. Suponemos que el seguimiento manual baja un 60 % y los reclamos un 50 %.
          </p>
          <div className="assumptions__grid">
            {(
              [
                ['followUpHoursPerWeek', 'Horas por semana que antes se iban en preguntar por pedidos', 1, false],
                ['hourlyCostUsd', 'Costo de una hora de trabajo (USD)', 1, false],
                ['disputeRate', 'Pedidos con reclamo (%)', 0.5, true],
                ['arsPerUsd', 'Pesos por dólar (para pasar los montos)', 10, false],
              ] as const
            ).map(([k, label, step, pct]) => (
              <div className="field" key={k}>
                <label htmlFor={`a-${k}`}>{label}</label>
                <input
                  id={`a-${k}`}
                  type="number"
                  min={0}
                  step={step}
                  value={pct ? +(assume[k] * 100).toFixed(2) : assume[k]}
                  onChange={(e) => {
                    const v = Math.max(0, Number(e.target.value) || 0);
                    setAssume((a) => ({ ...a, [k]: pct ? Math.min(v, 100) / 100 : v }));
                  }}
                />
              </div>
            ))}
          </div>
        </details>
      </section>

      <section className="card" aria-labelledby="inv-title">
        <h2 id="inv-title" className="card__title">
          <FileText size={24} aria-hidden /> Facturas
        </h2>
        {!inv.data ? (
          <p className="loading">
            <Loader2 className="spin" aria-hidden /> Cargando…
          </p>
        ) : inv.data.length === 0 ? (
          <p className="muted">Todavía no hay facturas.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Número</th>
                  <th>Concepto</th>
                  <th className="num">Monto</th>
                  <th>Estado</th>
                  <th>
                    <span className="sr-only">Ver</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {inv.data.map((i) => (
                  <tr key={i.id}>
                    <td>{formatDate(i.date)}</td>
                    <td>{i.number}</td>
                    <td>{i.description}</td>
                    <td className="num">{usd2.format(i.amountUsd)}</td>
                    <td>{i.status === 'paid' ? 'Pagada' : i.status === 'pending' ? 'Pendiente' : 'Rechazada'}</td>
                    <td>
                      <a className="link-btn" href={`#/factura/${i.id}`}>
                        Ver
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {s._links.cancel && (
        <section className="card cancel-box">
          <h2 className="card__title">Dar de baja</h2>
          <p>
            Podés darte de baja cuando quieras, sin llamadas. {s.status === 'active' ? `Seguís usando el plan hasta el ${formatDate(s.currentPeriodEnd)} y no se cobra más.` : 'Tu prueba termina ahora.'}
          </p>
          <button className="btn btn--ghost btn--lg btn--danger" onClick={() => setConfirmCancel(true)}>
            Dar de baja mi plan
          </button>
        </section>
      )}

      <ConfirmDialog
        open={confirmCancel}
        title="¿Querés dar de baja tu plan?"
        confirmLabel="Sí, dar de baja"
        busy={busy}
        onConfirm={cancel}
        onCancel={() => setConfirmCancel(false)}
      >
        <p>{s.status === 'active' ? `Vas a poder usar Smart Orders hasta el ${formatDate(s.currentPeriodEnd)}. Después no se cobra más.` : 'La prueba gratis termina ahora.'}</p>
        <p className="muted">Antes de irte podés descargar tus pedidos desde el Tablero (planilla CSV). Si cambiás de idea, podés volver.</p>
      </ConfirmDialog>
    </main>
  );
}

/* =========================== Checkout =========================== */

const TAX_CONDITIONS = ['Consumidor final', 'Monotributista', 'Responsable inscripto', 'Exento'];

export function CheckoutPage() {
  const { session, gateway } = useAuth();
  const sub = useLoad((t) => gateway.subscription(t));
  const q = hashQuery();
  const [planId, setPlanId] = useState(() => SELF_SERVE.find((p) => p.id === q.get('plan'))?.id ?? PLANS.find((p) => p.highlighted)!.id);
  const [cycle, setCycle] = useState<BillingCycle>('annual');
  const [billing, setBilling] = useState<BillingDetails>({ legalName: '', taxId: '', taxCondition: 'Responsable inscripto', email: session?.identity.email ?? '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Without ?plan=, start on the company's current plan.
    if (sub.data && !SELF_SERVE.some((p) => p.id === q.get('plan')) && SELF_SERVE.some((p) => p.id === sub.data!.planId)) setPlanId(sub.data.planId as PlanId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sub.data?.planId]);

  useEffect(() => {
    if (sub.data?.billing) setBilling(sub.data.billing);
    else if (sub.data) setBilling((b) => ({ ...b, legalName: b.legalName || sub.data!.organization.name }));
  }, [sub.data]);

  const plan = planById(planId);
  useEffect(() => {
    if (plan.annualOnly) setCycle('annual');
  }, [plan.annualOnly]);
  const amount = cycle === 'annual' ? plan.monthlyUsd * ANNUAL_MONTHS_PAID : plan.monthlyUsd;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const cs = await gateway.startCheckout(session!.token, { planId, cycle, billing });
      // Hosted payment page: card data never touches this app.
      if (cs.redirectUrl.startsWith('#')) location.hash = cs.redirectUrl;
      else location.assign(cs.redirectUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos iniciar el pago.');
      setBusy(false);
    }
  };

  return (
    <main className="container page page--narrow">
      <a href="#/plan" className="back">
        <ArrowLeft size={24} aria-hidden /> Volver a Mi plan
      </a>
      <h1 className="page__title">Elegí tu plan</h1>
      {error && (
        <div className="alert alert--error" role="alert">
          <AlertTriangle size={24} aria-hidden /> {error}
        </div>
      )}
      <form className="form" onSubmit={submit}>
        <fieldset className="card checkout-box" aria-label="Plan">
          <div className="segmented" role="group" aria-label="Forma de pago">
            <button
              type="button"
              className={cycle === 'monthly' ? 'is-active' : ''}
              aria-pressed={cycle === 'monthly'}
              disabled={plan.annualOnly}
              onClick={() => setCycle('monthly')}
            >
              Mensual
            </button>
            <button type="button" className={cycle === 'annual' ? 'is-active' : ''} aria-pressed={cycle === 'annual'} onClick={() => setCycle('annual')}>
              Anual · 2 meses gratis
            </button>
          </div>
          <div className="plan-pick">
            {SELF_SERVE.map((p) => (
              <label key={p.id} className={`plan-pick__opt ${planId === p.id ? 'is-on' : ''}`}>
                <input type="radio" name="plan" value={p.id} checked={planId === p.id} onChange={() => setPlanId(p.id)} />
                <span className="plan-pick__name">{p.name}</span>
                <span className="plan-pick__price">
                  {cycle === 'annual' || p.annualOnly ? (
                    <>
                      {usd.format(p.monthlyUsd * ANNUAL_MONTHS_PAID)} <small>/ año</small>
                    </>
                  ) : (
                    <>
                      {usd.format(p.monthlyUsd)} <small>/ mes</small>
                    </>
                  )}
                </span>
                <span className="muted">
                  {p.includedOrders.toLocaleString('es-AR')} pedidos · {p.users === 1 ? '1 persona' : `${p.users} personas`}
                  {p.annualOnly && ' · pago anual'}
                </span>
                {sub.data?.planId === p.id && sub.data.status === 'active' && <span className="pill pill--status pill--active">Tu plan actual</span>}
              </label>
            ))}
          </div>
          {plan.annualOnly && (
            <p className="muted">El plan {plan.name} se paga una vez por año: así la comisión del cobro no se come el precio.</p>
          )}
          <p className="muted">
            ¿Más de 1.500 pedidos por mes o varias sucursales? <a href="#/planes">El plan Empresa se arma a medida</a>.
          </p>
        </fieldset>

        <fieldset className="card checkout-box">
          <legend className="card__title">Datos para la factura</legend>
          <div className="field">
            <label htmlFor="legal">Nombre o razón social</label>
            <input id="legal" value={billing.legalName} onChange={(e) => setBilling({ ...billing, legalName: e.target.value })} autoComplete="organization" required />
          </div>
          <div className="field">
            <label htmlFor="taxcond">Condición frente al IVA</label>
            <select id="taxcond" value={billing.taxCondition} onChange={(e) => setBilling({ ...billing, taxCondition: e.target.value })}>
              {TAX_CONDITIONS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="taxid">
              CUIT o CUIL <span className="muted">(si querés factura A)</span>
            </label>
            <input id="taxid" inputMode="numeric" value={billing.taxId ?? ''} onChange={(e) => setBilling({ ...billing, taxId: e.target.value })} placeholder="30-12345678-9" />
          </div>
          <div className="field">
            <label htmlFor="bemail">Email para recibir la factura</label>
            <input id="bemail" type="email" value={billing.email} onChange={(e) => setBilling({ ...billing, email: e.target.value })} autoComplete="email" required />
          </div>
        </fieldset>

        <section className="card checkout-summary" aria-live="polite">
          <div>
            <span className="muted">Total a pagar hoy</span>
            <strong>{usd2.format(amount)}</strong>
            <span className="muted">
              Plan {plan.name} {cycle === 'annual' ? 'por 12 meses' : 'por 1 mes'} · USD + impuestos · se renueva solo, te das de baja cuando quieras
            </span>
          </div>
          <button className="btn btn--primary btn--xl" disabled={busy}>
            <Lock size={22} aria-hidden /> {busy ? 'Abriendo el pago…' : 'Ir a pagar'}
          </button>
        </section>
        <p className="muted secure-note">
          <ShieldCheck size={20} aria-hidden /> El pago lo procesa una pasarela de pago segura. Nosotros no vemos ni guardamos los datos de tu tarjeta.
        </p>
      </form>
    </main>
  );
}

/* =========================== Test payment page (demo only) =========================== */

export function TestPaymentPage() {
  const { session, gateway } = useAuth();
  const id = hashQuery().get('s') ?? '';
  const cs = useLoad((t) => gateway.checkoutStatus(t, id), [id]);
  const [busy, setBusy] = useState(false);

  if (!(gateway instanceof DemoGateway)) return null;
  const demo = gateway;

  const pay = async (approve: boolean) => {
    setBusy(true);
    await demo.completeTestPayment(session!.token, id, approve).catch(() => undefined);
    go(`checkout/resultado?s=${id}`);
  };

  return (
    <main className="test-pay">
      <div className="test-pay__banner" role="note">
        <AlertTriangle size={22} aria-hidden /> PASARELA DE PAGO DE PRUEBA — no se cobra dinero real. En producción, acá se abre la página segura del proveedor de pagos.
      </div>
      <section className="card test-pay__card">
        <h1 className="card__title">
          <Lock size={24} aria-hidden /> Pago seguro
        </h1>
        {cs.error && <div className="alert alert--error">{cs.error}</div>}
        {cs.data && <CheckoutSummary cs={cs.data} />}
        <p className="muted">Elegí qué querés simular:</p>
        <div className="actions">
          <button className="btn btn--primary btn--xl" disabled={busy || cs.data?.status !== 'open'} onClick={() => pay(true)}>
            <CheckCircle2 size={24} aria-hidden /> Simular pago aprobado
          </button>
          <button className="btn btn--ghost btn--lg" disabled={busy || cs.data?.status !== 'open'} onClick={() => pay(false)}>
            <XCircle size={22} aria-hidden /> Simular pago rechazado
          </button>
        </div>
      </section>
    </main>
  );
}

function CheckoutSummary({ cs }: { cs: CheckoutSession }) {
  const plan = planById(cs.planId);
  return (
    <p className="test-pay__amount">
      Smart Orders · Plan {plan.name} {cs.cycle === 'annual' ? 'anual' : 'mensual'}
      <strong>{usd2.format(cs.amountUsd)}</strong>
    </p>
  );
}

export function CheckoutResultPage() {
  const { gateway, session, setIdentity } = useAuth();
  const id = hashQuery().get('s') ?? '';
  const cs = useLoad((t) => gateway.checkoutStatus(t, id), [id]);

  // Payment may change what the person can see (e.g. after a lapsed trial).
  useEffect(() => {
    if (cs.data?.status === 'approved' && session) gateway.me(session.token).then(setIdentity, () => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cs.data?.status]);

  if (!cs.data) {
    return (
      <main className="container page">
        <p className="loading">
          <Loader2 className="spin" aria-hidden /> Confirmando el pago…
        </p>
      </main>
    );
  }
  const ok = cs.data.status === 'approved';
  return (
    <main className="container page page--narrow">
      <section className="card success">
        {ok ? <CheckCircle2 size={72} className="success__icon" aria-hidden /> : <XCircle size={72} className="fail__icon" aria-hidden />}
        <h1 className="page__title">{ok ? '¡Pago aprobado!' : cs.data.status === 'open' ? 'El pago todavía no se completó' : 'El pago no se aprobó'}</h1>
        <p className="lead">
          {ok
            ? `Tu plan ${planById(cs.data.planId).name} ya está activo. Te mandamos la factura por email.`
            : 'No se cobró nada. Podés probar de nuevo o usar otro medio de pago.'}
        </p>
        <div className="dialog__actions">
          {ok ? (
            <>
              {cs.data.invoiceId && (
                <a className="btn btn--ghost btn--lg" href={`#/factura/${cs.data.invoiceId}`}>
                  Ver la factura
                </a>
              )}
              <a className="btn btn--primary btn--xl" href="#/plan">
                Ir a Mi plan
              </a>
            </>
          ) : (
            <a className="btn btn--primary btn--xl" href={`#/checkout?plan=${cs.data.planId}`}>
              Probar de nuevo
            </a>
          )}
        </div>
      </section>
    </main>
  );
}

/* =========================== Invoice =========================== */

export function InvoicePage({ id }: { id: string }) {
  const { gateway } = useAuth();
  const inv = useLoad<Invoice>((t) => gateway.invoice(t, id), [id]);
  const i = inv.data;
  return (
    <main className="container page page--narrow">
      <a href="#/plan" className="back no-print">
        <ArrowLeft size={24} aria-hidden /> Volver a Mi plan
      </a>
      {inv.error && <div className="alert alert--error">{inv.error}</div>}
      {i && (
        <section className="card invoice">
          <header className="invoice__head">
            <div>
              <span className="brand__name">Smart Orders</span>
              <p className="muted">{gateway.mode === 'demo' ? 'Comprobante de ejemplo — sin validez fiscal' : 'Comprobante'}</p>
            </div>
            <div className="invoice__num">
              <strong>Factura {i.number}</strong>
              <span>{formatDate(i.date)}</span>
            </div>
          </header>
          <dl className="facts">
            <dt>Cliente</dt>
            <dd>{i.billing?.legalName ?? i.organization}</dd>
            {i.billing?.taxId && (
              <>
                <dt>CUIT/CUIL</dt>
                <dd>{i.billing.taxId}</dd>
              </>
            )}
            {i.billing?.taxCondition && (
              <>
                <dt>Condición IVA</dt>
                <dd>{i.billing.taxCondition}</dd>
              </>
            )}
            <dt>Concepto</dt>
            <dd>{i.description}</dd>
            <dt>Estado</dt>
            <dd>{i.status === 'paid' ? 'Pagada' : i.status === 'pending' ? 'Pendiente' : 'Rechazada'}</dd>
          </dl>
          <p className="invoice__total">
            Total <strong>{usd2.format(i.amountUsd)}</strong>
          </p>
          <button className="btn btn--ghost btn--lg no-print" onClick={() => window.print()}>
            <Printer size={20} aria-hidden /> Imprimir o guardar en PDF
          </button>
        </section>
      )}
    </main>
  );
}
