import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { GatewayError } from '@/api/gateway';
import type { Link, NewOrderInput, Order } from '@/domain/types';
import { useAuth } from './useAuth';

type OrdersValue = {
  orders: Order[];
  loading: boolean;
  error: string | null;
  /** Orders where the Gateway offers this person an action. */
  pending: number;
  refresh(): Promise<void>;
  act(link: Link): Promise<Order>;
  create(input: NewOrderInput & { finance: string; logistics: string }): Promise<Order>;
  /** Merge an order fetched elsewhere (e.g. detail page) into the store. */
  upsert(order: Order): void;
};

const Ctx = createContext<OrdersValue | null>(null);

/** One shared store, so every screen (and the nav badge) agrees. */
export function OrdersProvider({ children }: { children: ReactNode }) {
  const { session, gateway, logout } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      setOrders(await gateway.listOrders(session.token));
      setError(null);
    } catch (e) {
      if (e instanceof GatewayError && e.status === 401) logout('Tu sesión se cerró. Volvé a ingresar.');
      setError(e instanceof Error ? e.message : 'Algo salió mal.');
    } finally {
      setLoading(false);
    }
  }, [session, gateway, logout]);

  const canList = !!session?.identity._links.orders;
  useEffect(() => {
    setOrders([]);
    if (canList) refresh();
    else setLoading(false);
  }, [refresh, canList]);

  // Keep the list fresh when the person comes back to the tab.
  useEffect(() => {
    const on = () => document.visibilityState === 'visible' && canList && refresh();
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, [refresh, canList]);

  const upsert = useCallback((o: Order) => {
    setOrders((list) => (list.some((x) => x.id === o.id) ? list.map((x) => (x.id === o.id ? o : x)) : [o, ...list]));
  }, []);

  const act = useCallback(
    async (link: Link) => {
      if (!session) throw new Error('Sin sesión');
      const updated = await gateway.follow(session.token, link);
      upsert(updated);
      return updated;
    },
    [session, gateway, upsert],
  );

  const create = useCallback(
    async (input: NewOrderInput & { finance: string; logistics: string }) => {
      if (!session) throw new Error('Sin sesión');
      const created = await gateway.createOrder(session.token, input);
      upsert(created);
      return created;
    },
    [session, gateway, upsert],
  );

  const pending = useMemo(
    () => orders.filter((o) => Object.entries(o._links).some(([rel, l]) => rel !== 'self' && l.method === 'POST')).length,
    [orders],
  );

  const value = useMemo(
    () => ({ orders, loading, error, pending, refresh, act, create, upsert }),
    [orders, loading, error, pending, refresh, act, create, upsert],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useOrders() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useOrders must be used inside <OrdersProvider>');
  return ctx;
}
