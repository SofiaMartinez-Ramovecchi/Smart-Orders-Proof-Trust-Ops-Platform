import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, Pencil } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useOrders } from '@/hooks/useOrders';
import { go } from '@/hooks/useRoute';
import type { Directory, Order } from '@/domain/types';
import { formatMoney } from '@/lib/format';
import { useToast } from '@/components/Toast';

const MAX_TITLE = 100;
const MAX_DETAILS = 280;

type Step = 'form' | 'review' | 'done';

export function NewOrderPage() {
  const { session, gateway } = useAuth();
  const { create } = useOrders();
  const toast = useToast();
  const [step, setStep] = useState<Step>('form');
  const [dir, setDir] = useState<Directory | null>(null);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [amount, setAmount] = useState('');
  const [finance, setFinance] = useState('');
  const [logistics, setLogistics] = useState('');
  const [changeParties, setChangeParties] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<Order | null>(null);

  useEffect(() => {
    if (!session) return;
    gateway.directory(session.token).then((d) => {
      setDir(d);
      setFinance(d.finance[0]?.wallet ?? '');
      setLogistics(d.logistics[0]?.wallet ?? '');
    });
  }, [session, gateway]);

  // Accept "150.000", "150000", "150000,50".
  const amountNumber = Number(amount.replace(/\./g, '').replace(',', '.'));
  const nameOf = (list: Directory['finance'] | undefined, w: string) => list?.find((p) => p.wallet === w)?.name ?? '—';

  const validate = () => {
    const e: Record<string, string> = {};
    if (!title.trim()) e.title = 'Escribí qué querés pedir.';
    else if (title.length > MAX_TITLE) e.title = `Usá menos de ${MAX_TITLE} letras.`;
    if (details.length > MAX_DETAILS) e.details = `Usá menos de ${MAX_DETAILS} letras.`;
    if (!amount.trim()) e.amount = 'Escribí cuánto cuesta.';
    else if (!(amountNumber > 0)) e.amount = 'Escribí solo números, por ejemplo 150000.';
    if (!finance || !logistics) e.parties = 'Elegí quién cobra y quién envía.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const toReview = (ev: FormEvent) => {
    ev.preventDefault();
    if (validate()) {
      setStep('review');
      window.scrollTo({ top: 0 });
    } else {
      document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  };

  const submit = async () => {
    setBusy(true);
    try {
      const o = await create({ title: title.trim(), details: details.trim(), amount: amountNumber, finance, logistics });
      setCreated(o);
      setStep('done');
    } catch (e) {
      toast('error', e instanceof Error ? e.message : 'No pudimos enviar el pedido.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="container page page--narrow">
      <a href="#/" className="back">
        <ArrowLeft size={24} aria-hidden /> Volver al inicio
      </a>

      <ol className="wizard" aria-label="Pasos">
        {(['Completar', 'Revisar', 'Listo'] as const).map((label, i) => {
          const idx = ['form', 'review', 'done'].indexOf(step);
          return (
            <li key={label} className={i <= idx ? 'is-done' : ''} aria-current={i === idx ? 'step' : undefined}>
              <span>{i + 1}</span> {label}
            </li>
          );
        })}
      </ol>

      {step === 'form' && (
        <form className="card form" onSubmit={toReview} noValidate>
          <h1 className="page__title">Hacer un pedido</h1>

          <div className="field">
            <label htmlFor="title">¿Qué querés pedir?</label>
            <p className="field__hint" id="title-hint">
              Por ejemplo: «Sillas de oficina» o «Harina 000 x 50 kg».
            </p>
            <input
              id="title"
              value={title}
              maxLength={MAX_TITLE + 20}
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={!!errors.title}
              aria-describedby={`title-hint ${errors.title ? 'title-err' : ''}`}
              autoFocus
            />
            {errors.title && (
              <p className="field__error" id="title-err">
                {errors.title}
              </p>
            )}
          </div>

          <div className="field">
            <label htmlFor="details">
              Detalles <span className="muted">(si querés)</span>
            </label>
            <p className="field__hint" id="details-hint">
              Cantidad, color, talle o cualquier aclaración.
            </p>
            <textarea
              id="details"
              rows={3}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              aria-invalid={!!errors.details}
              aria-describedby="details-hint details-count"
            />
            <p className={`field__count ${details.length > MAX_DETAILS ? 'is-over' : ''}`} id="details-count">
              {details.length} de {MAX_DETAILS} letras
            </p>
            {errors.details && <p className="field__error">{errors.details}</p>}
          </div>

          <div className="field">
            <label htmlFor="amount">¿Cuánto cuesta en total?</label>
            <div className="money-input">
              <span aria-hidden>$</span>
              <input
                id="amount"
                inputMode="decimal"
                placeholder="150000"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, ''))}
                aria-invalid={!!errors.amount}
                aria-describedby={errors.amount ? 'amount-err' : undefined}
              />
            </div>
            {amountNumber > 0 && !errors.amount && <p className="field__hint">Son {formatMoney(amountNumber)}</p>}
            {errors.amount && (
              <p className="field__error" id="amount-err">
                {errors.amount}
              </p>
            )}
          </div>

          <fieldset className="field parties">
            <legend>¿Quién se encarga?</legend>
            {!changeParties ? (
              <p className="parties__summary">
                Cobra <strong>{nameOf(dir?.finance, finance)}</strong> y envía <strong>{nameOf(dir?.logistics, logistics)}</strong>.{' '}
                <button type="button" className="link-btn" onClick={() => setChangeParties(true)}>
                  <Pencil size={16} aria-hidden /> Cambiar
                </button>
              </p>
            ) : (
              <div className="parties__grid">
                <label>
                  Quién cobra
                  <select value={finance} onChange={(e) => setFinance(e.target.value)}>
                    {dir?.finance.map((p) => (
                      <option key={p.wallet} value={p.wallet}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Quién envía
                  <select value={logistics} onChange={(e) => setLogistics(e.target.value)}>
                    {dir?.logistics.map((p) => (
                      <option key={p.wallet} value={p.wallet}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            {errors.parties && <p className="field__error">{errors.parties}</p>}
          </fieldset>

          <button className="btn btn--primary btn--xl btn--block" type="submit">
            Seguir
          </button>
        </form>
      )}

      {step === 'review' && (
        <section className="card form">
          <h1 className="page__title">Revisá que esté todo bien</h1>
          <dl className="facts facts--big">
            <dt>Pedido</dt>
            <dd>{title}</dd>
            <dt>Detalles</dt>
            <dd>{details || '—'}</dd>
            <dt>Total</dt>
            <dd className="detail__amount">{formatMoney(amountNumber)}</dd>
            <dt>Cobra</dt>
            <dd>{nameOf(dir?.finance, finance)}</dd>
            <dt>Envía</dt>
            <dd>{nameOf(dir?.logistics, logistics)}</dd>
          </dl>
          <p className="muted">Al enviarlo queda firmado a tu nombre. Después vas a poder seguir cada paso.</p>
          <div className="dialog__actions">
            <button className="btn btn--ghost btn--lg" onClick={() => setStep('form')} disabled={busy}>
              <Pencil size={20} aria-hidden /> Corregir
            </button>
            <button className="btn btn--primary btn--xl" onClick={submit} disabled={busy}>
              {busy ? 'Enviando…' : 'Enviar pedido'}
            </button>
          </div>
        </section>
      )}

      {step === 'done' && created && (
        <section className="card success">
          <CheckCircle2 size={72} aria-hidden className="success__icon" />
          <h1 className="page__title">¡Pedido enviado!</h1>
          <p className="lead">
            Tu pedido N.º {created.number} quedó registrado. Ahora {nameOf(dir?.finance, finance)} tiene que confirmar el pago. Te va a aparecer acá cuando avance.
          </p>
          <div className="dialog__actions">
            <button className="btn btn--ghost btn--lg" onClick={() => go('')}>
              Ir al inicio
            </button>
            <button className="btn btn--primary btn--xl" onClick={() => go(`pedidos/${created.id}`)}>
              Ver mi pedido
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
