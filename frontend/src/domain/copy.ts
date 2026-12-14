import type { OrderStatus, Role } from './types';

/**
 * Plain-language copy. Everything a person reads lives here so the words
 * stay consistent across screens (and are easy to adjust later).
 */

export const STATUS_LABEL: Record<OrderStatus, string> = {
  Created: 'Pedido hecho',
  Paid: 'Pagado',
  Shipping: 'En camino',
  Delivered: 'Entregado',
  Received: 'Recibido y confirmado',
  Canceled: 'Cancelado',
};

/** Short label for step trackers and compact spaces. */
export const STATUS_SHORT: Record<OrderStatus, string> = {
  Created: 'Pedido',
  Paid: 'Pagado',
  Shipping: 'En camino',
  Delivered: 'Entregado',
  Received: 'Recibido',
  Canceled: 'Cancelado',
};

/** What happens next, told in one sentence. */
export const NEXT_STEP: Record<OrderStatus, string> = {
  Created: 'Falta que Finanzas confirme el pago.',
  Paid: 'Falta que Logística lo despache.',
  Shipping: 'Falta que Logística avise que llegó.',
  Delivered: 'Falta que el cliente confirme que lo recibió.',
  Received: 'Listo. Este pedido terminó bien.',
  Canceled: 'Este pedido fue cancelado.',
};

/** Who has to act for an order in a given status. */
export const RESPONSIBLE: Record<OrderStatus, 'customer' | 'finance' | 'logistics' | null> = {
  Created: 'finance',
  Paid: 'logistics',
  Shipping: 'logistics',
  Delivered: 'customer',
  Received: null,
  Canceled: null,
};

export const ROLE_LABEL: Record<Role, string> = {
  customer: 'Cliente',
  finance: 'Finanzas',
  logistics: 'Logística',
  manager: 'Gerencia',
  admin: 'Administración',
  legal: 'Consultoría legal',
  owner: 'Plataforma',
};

export const ROLE_DESCRIPTION: Record<Role, string> = {
  customer: 'Hago pedidos y confirmo cuando me llegan.',
  finance: 'Confirmo los pagos recibidos.',
  logistics: 'Despacho los pedidos y aviso cuando llegan.',
  manager: 'Veo cómo va todo: números, tiempos y demoras.',
  admin: 'Manejo el plan, los pagos y el equipo de mi empresa.',
  legal: 'Reviso el historial que nadie puede borrar y descargo evidencia. No puedo cambiar nada.',
  owner: 'Veo ingresos, costos y uso de todos los clientes.',
};

/**
 * Friendly button copy for each action rel the Gateway may send.
 * Unknown rels fall back to the link's own `title`.
 */
export const ACTION_COPY: Record<
  string,
  { label: string; confirmTitle: string; confirmBody: string; done: string }
> = {
  'mark-paid': {
    label: 'Ya recibí el pago',
    confirmTitle: '¿Confirmás que el pago llegó?',
    confirmBody: 'Vas a dejar registrado que el pago de este pedido ya se recibió.',
    done: 'Listo, el pago quedó registrado.',
  },
  'mark-shipping': {
    label: 'Ya lo despaché',
    confirmTitle: '¿Confirmás que el pedido salió?',
    confirmBody: 'Vas a dejar registrado que el pedido ya está en camino.',
    done: 'Listo, el pedido figura en camino.',
  },
  'mark-delivered': {
    label: 'Ya lo entregué',
    confirmTitle: '¿Confirmás que el pedido se entregó?',
    confirmBody: 'Vas a dejar registrado que el pedido llegó a destino.',
    done: 'Listo, el pedido figura entregado.',
  },
  'mark-received': {
    label: 'Sí, lo recibí bien',
    confirmTitle: '¿Te llegó el pedido completo y bien?',
    confirmBody: 'Vas a dejar registrado que lo recibiste. Con esto el pedido termina.',
    done: '¡Gracias! El pedido quedó terminado.',
  },
};
