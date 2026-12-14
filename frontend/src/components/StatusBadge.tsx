import { CircleDot, Wallet, Truck, PackageCheck, BadgeCheck, Ban } from 'lucide-react';
import type { OrderStatus } from '@/domain/types';
import { STATUS_LABEL } from '@/domain/copy';

export const STATUS_ICON = {
  Created: CircleDot,
  Paid: Wallet,
  Shipping: Truck,
  Delivered: PackageCheck,
  Received: BadgeCheck,
  Canceled: Ban,
} as const;

/** Status always shows icon + words, never color alone. */
export function StatusBadge({ status, large }: { status: OrderStatus; large?: boolean }) {
  const Icon = STATUS_ICON[status];
  return (
    <span className={`badge badge--${status.toLowerCase()} ${large ? 'badge--lg' : ''}`}>
      <Icon aria-hidden size={large ? 24 : 18} />
      {STATUS_LABEL[status]}
    </span>
  );
}
