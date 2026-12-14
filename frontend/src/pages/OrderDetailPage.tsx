import { useEffect, useState } from 'react';
import { ArrowLeft, ShieldCheck, Loader2, Hand, Printer } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useOrders } from '@/hooks/useOrders';
import type { Link, Order, OrderStatus } from '@/domain/types';
import { WORKFLOW } from '@/domain/types';
import { NEXT_STEP, STATUS_LABEL } from '@/domain/copy';
import { formatDateTime, formatMoney, shortWallet } from '@/lib/format';
import { StatusBadge } from '@/components/StatusBadge';
import { OrderSteps } from '@/components/OrderSteps';
import { OrderActions, actionLinks } from '@/components/OrderActions';

const STAMP: Record<OrderStatus, keyof Order['timestamps'] | null> = {
  Created: 'createdAt',
  Paid: 'paidAt',
  Shipping: 'shippedAt',
  Delivered: 'deliveredAt',
  Received: 'receivedAt',
  Canceled: null,
};

const SIGNED_BY: Record<OrderStatus, 'customer' | 'finance' | 'logistics' | null> = {
  Created: 'customer',
  Paid: 'finance',
  Shipping: 'logistics',
  Delivered: 'logistics',
  Received: 'customer',
  Canceled: null,
};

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
              <ShieldCheck size={24} aria-hidden /> Ver comprobantes de verificación
            </summary>
            <p className="muted">
              Cada paso lo firmó digitalmente la persona responsable y quedó guardado en la blockchain de Solana. Nadie, ni siquiera nosotros, puede modificarlo.
            </p>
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
                        · firmó {order.parties[who].name} ({shortWallet(order.parties[who].wallet)})
                      </span>
                    )}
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
