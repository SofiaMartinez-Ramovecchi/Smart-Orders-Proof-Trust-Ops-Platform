import { useEffect, useState } from 'react';
import { ArrowLeft, ShieldCheck, Loader2, Hand, Printer, FileDown } from 'lucide-react';
import { SIGNED_BY, STAMP, download, evidencePackage } from '@/lib/evidence';
import { useAuth } from '@/hooks/useAuth';
import { useOrders } from '@/hooks/useOrders';
import type { Link, Order } from '@/domain/types';
import { WORKFLOW } from '@/domain/types';
import { NEXT_STEP, STATUS_LABEL } from '@/domain/copy';
import { formatDateTime, formatMoney } from '@/lib/format';
import { StatusBadge } from '@/components/StatusBadge';
import { OrderSteps } from '@/components/OrderSteps';
import { OrderActions, actionLinks } from '@/components/OrderActions';

export function OrderDetailPage({ id }: { id: string }) {
  const { session, gateway } = useAuth();
  const store = useOrders();
  const cached = store.orders.find((o) => o.id === id) ?? null;
  const [order, setOrder] = useState<Order | null>(cached);
  const [error, setError] = useState<string | null>(null);
  const [printing, setPrinting] = useState(false);

  // Open the proofs section for printing, then restore.
  const print = () => {
    setPrinting(true);
    setTimeout(() => {
      window.print();
      setPrinting(false);
    }, 50);
  };

  useEffect(() => {
    if (!session) return;
    gateway.getOrder(session.token, id).then(
      (o) => {
        setOrder(o);
        store.upsert(o);
      },
      (e) => setError(e.message),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, session, gateway]);

  const act = async (link: Link) => {
    const updated = await store.act(link);
    setOrder(updated);
    return updated;
  };

  return (
    <main className="container page page--narrow">
      <a href="#/pedidos" className="back no-print">
        <ArrowLeft size={24} aria-hidden /> Volver a pedidos
      </a>

      {error && <div className="alert alert--error">{error}</div>}
      {!order && !error && (
        <p className="loading">
          <Loader2 className="spin" aria-hidden /> Cargando pedido…
        </p>
      )}

      {order && (
        <>
          <header className="detail__head">
            <span className="order-card__num">Pedido N.º {order.number}</span>
            <h1 className="page__title">{order.title}</h1>
            <p className="detail__amount">{formatMoney(order.amount)}</p>
            <button className="btn btn--ghost detail__print no-print" onClick={print}>
              <Printer size={20} aria-hidden /> Imprimir comprobante
            </button>
            {session?.identity._links.audit && (
              <button
                className="btn btn--ghost detail__print no-print"
                onClick={async () => {
                  const pkg = await evidencePackage(order, session.identity.name, gateway.mode);
                  download(`evidencia-pedido-${order.number}.json`, JSON.stringify(pkg, null, 2), 'application/json');
                }}
              >
                <FileDown size={20} aria-hidden /> Descargar evidencia
              </button>
            )}
            <p className="print-only muted">Comprobante emitido el {formatDateTime(new Date().toISOString())} · Smart Orders</p>
          </header>

          <section className={`card status-card ${actionLinks(order).length ? 'status-card--turn' : ''}`}>
            <p className="status-card__now">
              Estado: <StatusBadge status={order.status} large />
            </p>
            <p className="status-card__next">{NEXT_STEP[order.status]}</p>
            {actionLinks(order).length > 0 && (
              <>
                <p className="status-card__turn">
                  <Hand size={22} aria-hidden /> Este paso te toca a vos:
                </p>
                <OrderActions order={order} act={act} />
              </>
            )}
          </section>

          <section className="card">
            <h2 className="card__title">Cómo va</h2>
            <OrderSteps order={order} />
          </section>

          <section className="card">
            <h2 className="card__title">Datos del pedido</h2>
            <dl className="facts">
              <dt>Qué se pidió</dt>
              <dd>{order.details || '—'}</dd>
              <dt>Cliente</dt>
              <dd>{order.parties.customer.name}</dd>
              <dt>Cobra</dt>
              <dd>{order.parties.finance.name}</dd>
              <dt>Envía</dt>
              <dd>{order.parties.logistics.name}</dd>
              <dt>Fecha del pedido</dt>
              <dd>{formatDateTime(order.timestamps.createdAt)}</dd>
            </dl>
          </section>

          <details className="card proof" open={printing || undefined}>
            <summary>
              <ShieldCheck size={24} aria-hidden /> Ver los sellos de cada paso
            </summary>
            {order.proofs.Created ? (
              <p className="muted">
                Cada paso quedó sellado con fecha, hora y quién lo hizo, en un registro que nadie puede modificar, ni siquiera nosotros. Cualquiera puede verificarlo con el
                código de cada paso (<a href="#/docs/verificar">cómo verificar</a>).
              </p>
            ) : (
              <p className="muted">
                En este plan se sellan los dos momentos que importan en un reclamo: <strong>el cobro</strong> y <strong>la recepción</strong>. Los demás pasos quedan
                guardados con fecha y persona. Cualquiera puede verificar los sellos con su código (<a href="#/docs/verificar">cómo verificar</a>).
              </p>
            )}
            {!Object.keys(order.proofs).length && <p>Todavía no hay pasos sellados en este pedido.</p>}
            <ul className="proof__list">
              {WORKFLOW.filter((s) => order.proofs[s]).map((s) => {
                const stamp = STAMP[s];
                const who = SIGNED_BY[s];
                return (
                  <li key={s}>
                    <strong>{STATUS_LABEL[s]}</strong>
                    {stamp && order.timestamps[stamp] && <span> · {formatDateTime(order.timestamps[stamp]!)}</span>}
                    {who && (
                      <span className="muted">
                        {' '}
                        · lo hizo {order.parties[who].name}
                      </span>
                    )}
                    <span className="muted small">Código de verificación:</span>
                    <code className="proof__sig" title={order.proofs[s]}>
                      {order.proofs[s]}
                    </code>
                  </li>
                );
              })}
            </ul>
          </details>
        </>
      )}
    </main>
  );
}
