import { useMemo, useState } from 'react';
import { Check, ArrowLeft, Calculator, ShieldCheck } from 'lucide-react';
import { ANNUAL_MONTHS_PAID, PLANS, ROI_DEFAULTS, EFFECT, roi, type RoiInput } from '@/lib/pricing';
import { useAuth } from '@/hooks/useAuth';

const SALES_EMAIL = (import.meta.env.VITE_SALES_EMAIL as string | undefined)?.trim();

const usd = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const usd2 = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });

type FieldDef = { key: keyof RoiInput; label: string; hint: string; step: number; percent?: boolean };

const FIELDS: FieldDef[] = [
  { key: 'ordersPerMonth', label: 'Pedidos por mes', hint: 'Cuántos pedidos mueve tu empresa en un mes normal.', step: 10 },
  { key: 'avgOrderUsd', label: 'Valor promedio de un pedido (USD)', hint: 'Lo que vale un pedido típico.', step: 10 },
  { key: 'followUpHoursPerWeek', label: 'Horas por semana preguntando «¿en qué anda el pedido?»', hint: 'Sumá llamadas, mensajes y mails de todo el equipo.', step: 1 },
  { key: 'hourlyCostUsd', label: 'Costo de una hora de trabajo (USD)', hint: 'Sueldo + cargas, dividido por las horas del mes.', step: 1 },
  { key: 'disputeRate', label: 'Pedidos con reclamo o discusión (%)', hint: '«No me llegó», «no me pagaron», «llegó tarde».', step: 0.5, percent: true },
  { key: 'hoursPerDispute', label: 'Horas para resolver cada reclamo', hint: 'Buscar papeles, llamar, acordar.', step: 0.5 },
  { key: 'lossPerDisputeShare', label: 'Parte del pedido que se pierde en un reclamo (%)', hint: 'Descuentos, reenvíos o cobros que no se hacen.', step: 1, percent: true },
];

export function PricingPage() {
  const { session } = useAuth();
  const [annual, setAnnual] = useState(true);
  const [input, setInput] = useState<RoiInput>(ROI_DEFAULTS);
  const r = useMemo(() => roi(input), [input]);

  return (
    <main className="container page page--wide pricing">
      <a href="#/" className="back">
        <ArrowLeft size={24} aria-hidden /> {session ? 'Volver al inicio' : 'Volver'}
      </a>

      <header className="pricing__head">
        <h1 className="page__title">Planes y precios</h1>
        <p className="lead">Sin instalación. 14 días de prueba gratis. Cancelás cuando quieras.</p>
        <div className="segmented" role="group" aria-label="Forma de pago">
          <button className={!annual ? 'is-active' : ''} aria-pressed={!annual} onClick={() => setAnnual(false)}>
            Pago mensual
          </button>
          <button className={annual ? 'is-active' : ''} aria-pressed={annual} onClick={() => setAnnual(true)}>
            Pago anual · 2 meses gratis
          </button>
        </div>
      </header>

      <div className="plans">
        {PLANS.map((p) => (
          <section key={p.id} className={`card plan ${p.highlighted ? 'plan--featured' : ''}`} aria-labelledby={`plan-${p.id}`}>
            {p.highlighted && <span className="plan__ribbon">El más elegido</span>}
            <h2 id={`plan-${p.id}`} className="plan__name">
              {p.name}
            </h2>
            <p className="plan__pitch">{p.pitch}</p>
            {p.custom ? (
              <p className="plan__price">
                <strong>A medida</strong>
              </p>
            ) : (
              <p className="plan__price">
                <strong>{usd.format(p.monthlyUsd)}</strong>
                <span> / mes</span>
              </p>
            )}
            <p className="muted plan__billing">
              {p.custom
                ? 'Precio según volumen y sucursales'
                : p.annualOnly
                  ? `${usd.format(p.monthlyUsd * ANNUAL_MONTHS_PAID)} por año, en un solo pago`
                  : annual
                    ? `${usd.format(p.monthlyUsd * ANNUAL_MONTHS_PAID)} por año (2 meses gratis)`
                    : 'Facturado mes a mes'}{' '}
              · USD + impuestos
            </p>
            <ul className="plan__features">
              {p.features.map((f) => (
                <li key={f}>
                  <Check size={20} aria-hidden /> {f}
                </li>
              ))}
            </ul>
            <p className="muted plan__overage">Pedido extra: {usd2.format(p.overagePerOrderUsd)}</p>

            <a
              className={`btn btn--lg btn--block ${p.highlighted ? 'btn--primary' : 'btn--ghost'}`}
              href={p.custom ? (SALES_EMAIL ? `mailto:${SALES_EMAIL}?subject=Smart%20Orders%20Empresa` : '#/planes') : session?.identity._links.billing ? `#/checkout?plan=${p.id}` : `#/registro?plan=${p.id}`}
              onClick={(e) => {
                if (p.custom && !SALES_EMAIL) {
                  e.preventDefault();
                  document.getElementById('contacto')?.scrollIntoView({ behavior: 'smooth' });
                }
              }}
            >
              {p.custom ? 'Hablar con ventas' : 'Probar 14 días gratis'}
            </a>
          </section>
        ))}
      </div>

      <section className="card roi" aria-labelledby="roi-title">
        <h2 id="roi-title" className="card__title">
          <Calculator size={26} aria-hidden /> ¿Cuánto te ahorrás? Calculalo con tus números
        </h2>
        <div className="roi__grid">
          <form className="roi__form" onSubmit={(e) => e.preventDefault()}>
            {FIELDS.map((f) => {
              const raw = input[f.key];
              const shown = f.percent ? +(raw * 100).toFixed(2) : raw;
              return (
                <div className="field" key={f.key}>
                  <label htmlFor={`roi-${f.key}`}>{f.label}</label>
                  <p className="field__hint">{f.hint}</p>
                  <input
                    id={`roi-${f.key}`}
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step={f.step}
                    value={shown}
                    onChange={(e) => {
                      const v = Math.max(0, Number(e.target.value) || 0);
                      setInput((s) => ({ ...s, [f.key]: f.percent ? Math.min(v, 100) / 100 : v }));
                    }}
                  />
                </div>
              );
            })}
          </form>

          <div className="roi__result" aria-live="polite">
            <p className="roi__label">Ahorro estimado por mes</p>
            <p className="roi__big">{usd.format(r.savings.total)}</p>
            <dl className="roi__rows">
              <dt>Menos tiempo persiguiendo pedidos</dt>
              <dd>{usd.format(r.savings.followUp)}</dd>
              <dt>Menos horas resolviendo reclamos</dt>
              <dd>{usd.format(r.savings.disputeTime)}</dd>
              <dt>Menos plata perdida en reclamos</dt>
              <dd>{usd.format(r.savings.disputeLoss)}</dd>
              <dt className="roi__cost">
                Plan sugerido: <strong>{r.plan.name}</strong>
              </dt>
              <dd className="roi__cost">− {usd.format(r.costUsd)}</dd>
              <dt className="roi__net">Te queda a favor</dt>
              <dd className={`roi__net ${r.netUsd >= 0 ? 'is-good' : 'is-bad'}`}>{usd.format(r.netUsd)}</dd>
            </dl>
            <div className="roi__kpis">
              <div>
                <span className="roi__label">Retorno</span>
                <strong>{r.roi !== null ? `${(r.roi + 1).toFixed(1).replace('.', ',')}×` : '—'}</strong>
                <span className="muted">por cada dólar</span>
              </div>
              <div>
                <span className="roi__label">Se paga solo en</span>
                <strong>{r.paybackDays !== null ? `${Math.max(1, Math.ceil(r.paybackDays))} días` : '—'}</strong>
              </div>
            </div>
            <p className="muted roi__note">
              Estimación, no garantía. Suponemos que el seguimiento manual baja un {Math.round(EFFECT.followUpReduction * 100)} % y los reclamos un{' '}
              {Math.round(EFFECT.disputeReduction * 100)} %. Cambiá los números de la izquierda por los tuyos.
            </p>
          </div>
        </div>
      </section>

      <section id="contacto" className="card trust">
        <ShieldCheck size={36} aria-hidden />
        <div>
          <h2 className="card__title">¿Por qué confiar?</h2>
          <p>
            Cada paso de un pedido queda sellado con fecha, hora y quién lo hizo, en un registro público que nadie puede modificar: ni tu proveedor, ni tu cliente, ni
            nosotros. Es la prueba que cierra cualquier discusión. <a href="#/docs/transparencia">Cómo funciona por dentro</a>.
          </p>
          <p className="trust__contact">
            {SALES_EMAIL ? (
              <>
                ¿Querés una demo para tu equipo? Escribinos a <a href={`mailto:${SALES_EMAIL}`}>{SALES_EMAIL}</a>.
              </>
            ) : (
              <>¿Querés una demo para tu equipo? Pedila a quien te compartió esta página.</>
            )}
          </p>
        </div>
      </section>
    </main>
  );
}
