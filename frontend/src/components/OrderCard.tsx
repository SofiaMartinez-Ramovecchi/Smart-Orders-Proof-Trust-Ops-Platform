import { ChevronRight, Hand } from 'lucide-react';
import type { Link, Order } from '@/domain/types';
import { NEXT_STEP } from '@/domain/copy';
import { formatMoney, timeAgo } from '@/lib/format';
import { go } from '@/hooks/useRoute';
import { StatusBadge } from './StatusBadge';
import { OrderActions, actionLinks } from './OrderActions';

type Props = { order: Order; act?(link: Link): Promise<Order>; showCustomer?: boolean };

export function OrderCard({ order, act, showCustomer = true }: Props) {
  const yourTurn = actionLinks(order).length > 0;
  const open = () => go(`pedidos/${order.id}`);
  return (
    <article className={`order-card ${yourTurn ? 'order-card--turn' : ''}`}>
      <button className="order-card__main" onClick={open} aria-label={`Ver pedido ${order.number}: ${order.title}`}>
        <div className="order-card__top">
          <span className="order-card__num">N.º {order.number}</span>
          {yourTurn && (
            <span className="pill pill--turn">
              <Hand size={16} aria-hidden /> Te toca a vos
            </span>
          )}
        </div>
        <h3 className="order-card__title">{order.title}</h3>
        {showCustomer && <p className="order-card__who">{order.parties.customer.name}</p>}
        <div className="order-card__meta">
          <StatusBadge status={order.status} />
          <span className="order-card__amount">{formatMoney(order.amount)}</span>
        </div>
        <p className="order-card__next">
          {NEXT_STEP[order.status]} <span className="muted">· Pedido {timeAgo(order.timestamps.createdAt)}</span>
        </p>
        <ChevronRight className="order-card__chev" aria-hidden size={28} />
      </button>
      {yourTurn && act && (
        <div className="order-card__actions">
          <OrderActions order={order} act={act} size="md" />
        </div>
      )}
    </article>
  );
}
