import { Check } from 'lucide-react';
import type { Order } from '@/domain/types';
import { WORKFLOW } from '@/domain/types';
import { STATUS_SHORT } from '@/domain/copy';
import { formatDateShort } from '@/lib/format';

const STAMP = ['createdAt', 'paidAt', 'shippedAt', 'deliveredAt', 'receivedAt'] as const;

/** Five-step tracker, like following a parcel. */
export function OrderSteps({ order }: { order: Order }) {
  const current = WORKFLOW.indexOf(order.status);
  return (
    <ol className="steps" aria-label="Avance del pedido">
      {WORKFLOW.map((s, i) => {
        const done = i <= current;
        const isCurrent = i === current;
        const when = order.timestamps[STAMP[i]];
        return (
          <li
            key={s}
            className={`steps__item ${done ? 'is-done' : ''} ${isCurrent ? 'is-current' : ''}`}
            aria-current={isCurrent ? 'step' : undefined}
          >
            <span className="steps__dot" aria-hidden>
              {done ? <Check size={20} strokeWidth={3} /> : i + 1}
            </span>
            <span className="steps__label">{STATUS_SHORT[s]}</span>
            <span className="steps__date">{when ? formatDateShort(when) : 'Pendiente'}</span>
            <span className="sr-only">{done ? 'hecho' : 'pendiente'}</span>
          </li>
        );
      })}
    </ol>
  );
}
