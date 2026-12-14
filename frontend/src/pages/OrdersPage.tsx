import { useMemo, useState } from 'react';
import { Search, Loader2, PackageSearch } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useOrders } from '@/hooks/useOrders';
import { hashQuery } from '@/hooks/useRoute';
import { OrderCard } from '@/components/OrderCard';
import { actionLinks } from '@/components/OrderActions';
import type { Order } from '@/domain/types';
import { STATUS_LABEL } from '@/domain/copy';

type Filter = 'todos' | 'turno' | 'curso' | 'terminados';
const FILTERS: Array<[Filter, string, (o: Order) => boolean]> = [
  ['todos', 'Todos', () => true],
  ['turno', 'Te toca a vos', (o) => actionLinks(o).length > 0],
  ['curso', 'En curso', (o) => o.status !== 'Received' && o.status !== 'Canceled'],
  ['terminados', 'Terminados', (o) => o.status === 'Received'],
];

const PAGE = 15;

export function OrdersPage() {
  const { role } = useAuth();
  const { orders, loading, error, act } = useOrders();
  const [filter, setFilter] = useState<Filter>(() => (hashQuery().get('f') as Filter) || 'todos');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(PAGE);

  const visible = useMemo(() => {
    const test = FILTERS.find(([k]) => k === filter)![2];
    const needle = q.trim().toLowerCase().replace(/^n\.?º?\s*/, '');
    return orders.filter(
      (o) =>
        test(o) &&
        (!needle ||
          String(o.number).includes(needle) ||
          o.title.toLowerCase().includes(needle) ||
          o.parties.customer.name.toLowerCase().includes(needle) ||
          STATUS_LABEL[o.status].toLowerCase().includes(needle)),
    );
  }, [orders, filter, q]);

  return (
    <main className="container page">
      <h1 className="page__title">{role === 'customer' ? 'Mis pedidos' : 'Pedidos'}</h1>

      <div className="toolbar">
        <label className="search">
          <Search size={24} aria-hidden />
          <span className="sr-only">Buscar por nombre, cliente o número de pedido</span>
          <input
            type="search"
            placeholder="Buscar pedido"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(PAGE);
            }}
          />
        </label>
        <div className="chips" role="group" aria-label="Mostrar">
          {FILTERS.map(([key, label, test]) => (
            <button
              key={key}
              className={`chip ${filter === key ? 'is-active' : ''}`}
              aria-pressed={filter === key}
              onClick={() => {
                setFilter(key);
                setLimit(PAGE);
              }}
            >
              {label} <span className="chip__count">{orders.filter(test).length}</span>
            </button>
          ))}
        </div>
      </div>

      {error && <div className="alert alert--error">{error}</div>}
      {loading && !orders.length ? (
        <p className="loading">
          <Loader2 className="spin" aria-hidden /> Cargando pedidos…
        </p>
      ) : visible.length === 0 ? (
        <div className="empty">
          <PackageSearch size={44} aria-hidden />
          <p>No hay pedidos para mostrar con esta búsqueda.</p>
          {(q || filter !== 'todos') && (
            <button className="btn btn--ghost btn--lg" onClick={() => (setQ(''), setFilter('todos'))}>
              Ver todos los pedidos
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="muted" aria-live="polite">
            Mostrando {Math.min(limit, visible.length)} de {visible.length} pedidos
          </p>
          <div className="order-list">
            {visible.slice(0, limit).map((o) => (
              <OrderCard key={o.id} order={o} act={act} showCustomer={role !== 'customer'} />
            ))}
          </div>
          {visible.length > limit && (
            <button className="btn btn--ghost btn--lg btn--block" onClick={() => setLimit((l) => l + PAGE)}>
              Mostrar más pedidos
            </button>
          )}
        </>
      )}
    </main>
  );
}
