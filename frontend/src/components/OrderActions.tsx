import { useState } from 'react';
import type { Link, Order } from '@/domain/types';
import { ACTION_COPY } from '@/domain/copy';
import { formatMoney } from '@/lib/format';
import { ConfirmDialog } from './ConfirmDialog';
import { useToast } from './Toast';

/** Actions the Gateway offers for this order and this person (HATEOAS). */
export function actionLinks(order: Order): Array<[string, Link]> {
  return Object.entries(order._links).filter(([rel, l]) => rel !== 'self' && l.method === 'POST');
}

type Props = {
  order: Order;
  act(link: Link): Promise<Order>;
  size?: 'lg' | 'md';
};

export function OrderActions({ order, act, size = 'lg' }: Props) {
  const toast = useToast();
  const [pending, setPending] = useState<[string, Link] | null>(null);
  const [busy, setBusy] = useState(false);
  const actions = actionLinks(order);
  if (!actions.length) return null;

  const confirm = async () => {
    if (!pending) return;
    const [rel, link] = pending;
    setBusy(true);
    try {
      await act(link);
      toast('ok', ACTION_COPY[rel]?.done ?? 'Listo, quedó registrado.');
      setPending(null);
    } catch (e) {
      toast('error', e instanceof Error ? e.message : 'No se pudo guardar. Probá de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  const copy = pending ? ACTION_COPY[pending[0]] : undefined;

  return (
    <>
      <div className="actions">
        {actions.map(([rel, link]) => (
          <button
            key={rel}
            className={`btn btn--primary ${size === 'lg' ? 'btn--xl' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              setPending([rel, link]);
            }}
          >
            {ACTION_COPY[rel]?.label ?? link.title ?? rel}
          </button>
        ))}
      </div>
      <ConfirmDialog
        open={!!pending}
        title={copy?.confirmTitle ?? '¿Confirmás este paso?'}
        confirmLabel="Sí, confirmar"
        busy={busy}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      >
        <p className="dialog__order">
          <strong>Pedido N.º {order.number}:</strong> {order.title} — {formatMoney(order.amount)}
        </p>
        <p>{copy?.confirmBody ?? pending?.[1].title}</p>
        <p className="muted">Queda firmado y guardado de forma permanente: después no se puede deshacer.</p>
      </ConfirmDialog>
    </>
  );
}
