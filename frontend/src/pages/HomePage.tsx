import { PlusCircle, BarChart3, PartyPopper, ArrowRight, Loader2, Building2, Users, CreditCard, ScrollText } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useOrders } from '@/hooks/useOrders';
import { OrderCard } from '@/components/OrderCard';
import { actionLinks } from '@/components/OrderActions';
import { needsAttention, kpis, inPeriod } from '@/lib/stats';
import { formatMoney } from '@/lib/format';

function greeting() {
  const h = new Date().getHours();
  return h < 13 ? 'Buen día' : h < 20 ? 'Buenas tardes' : 'Buenas noches';
}

export function HomePage() {
  const { session, role } = useAuth();
  const { orders, loading, error, act } = useOrders();
  if (!session || !role) return null;
  // "Marta (Finanzas)" → "Marta"; a business name stays whole.
  const firstName = session.identity.name.includes('(') ? session.identity.name.split('(')[0].trim() : session.identity.name;
  const todo = orders.filter((o) => actionLinks(o).length > 0);
  const open = orders.filter((o) => o.status !== 'Received' && o.status !== 'Canceled' && actionLinks(o).length === 0);
  const links = session.identity._links;
  // Only people who move orders forward get a to-do list.
  const works = session.identity.roles.some((r) => r === 'customer' || r === 'finance' || r === 'logistics');
  const onlyCustomer = session.identity.roles.every((r) => r === 'customer');

  return (
    <main className="container page">
      <h1 className="page__title">
        {greeting()}, {firstName}
      </h1>

      {links['create-order'] && (
        <a href="#/nuevo" className="big-cta">
          <PlusCircle size={40} aria-hidden />
          <span>
            <strong>Hacer un pedido nuevo</strong>
            <span>Te lleva menos de un minuto</span>
          </span>
          <ArrowRight size={32} aria-hidden />
        </a>
      )}

      {links.platform && (
        <a href="#/plataforma" className="big-cta">
          <Building2 size={40} aria-hidden />
          <span>
            <strong>Ver la plataforma</strong>
            <span>Ingresos, clientes, uso de cada plan y costos de red</span>
          </span>
          <ArrowRight size={32} aria-hidden />
        </a>
      )}

      {links.audit && !links.analytics && (
        <a href="#/historial" className="big-cta">
          <ScrollText size={40} aria-hidden />
          <span>
            <strong>Ver el historial</strong>
            <span>Cada paso de cada pedido, con quién lo hizo y cuándo. Nadie lo puede borrar.</span>
          </span>
          <ArrowRight size={32} aria-hidden />
        </a>
      )}

      {(links.billing || links.team) && (
        <div className="quick-links">
          {links.billing && (
            <a href="#/plan" className="quick-link">
              <CreditCard size={32} aria-hidden />
              <span>
                <strong>Mi plan</strong>
                <span>Uso, pagos, facturas y cuánto te ahorra</span>
              </span>
            </a>
          )}
          {links.team && (
            <a href="#/equipo" className="quick-link">
              <Users size={32} aria-hidden />
              <span>
                <strong>Equipo</strong>
                <span>Invitar personas y cambiar permisos</span>
              </span>
            </a>
          )}
        </div>
      )}

      {links.analytics && <ManagerSummary orders={orders} />}

      {error && <div className="alert alert--error">{error}</div>}
      {!links.orders ? null : loading && !orders.length ? (
        <p className="loading">
          <Loader2 className="spin" aria-hidden /> Cargando tus pedidos…
        </p>
      ) : (
        works && (
          <>
            <section className="section" aria-labelledby="todo-title">
              <h2 id="todo-title" className="section__title">
                {todo.length === 0
                  ? 'No tenés nada pendiente'
                  : todo.length === 1
                    ? 'Tenés 1 cosa para hacer'
                    : `Tenés ${todo.length} cosas para hacer`}
              </h2>
              {todo.length === 0 ? (
                <div className="empty">
                  <PartyPopper size={44} aria-hidden />
                  <p>¡Todo al día! Cuando haya algo para hacer, te va a aparecer acá.</p>
                </div>
              ) : (
                <div className="order-list">
                  {todo.slice(0, 6).map((o) => (
                    <OrderCard key={o.id} order={o} act={act} showCustomer={!onlyCustomer} />
                  ))}
                  {todo.length > 6 && (
                    <a className="btn btn--ghost btn--lg" href="#/pedidos?f=turno">
                      Ver las {todo.length} pendientes
                    </a>
                  )}
                </div>
              )}
            </section>

            {onlyCustomer && open.length > 0 && (
              <section className="section" aria-labelledby="open-title">
                <h2 id="open-title" className="section__title">
                  Pedidos en camino
                </h2>
                <p className="section__hint">Estos avanzan solos: no tenés que hacer nada por ahora.</p>
                <div className="order-list">
                  {open.slice(0, 4).map((o) => (
                    <OrderCard key={o.id} order={o} showCustomer={false} />
                  ))}
                </div>
              </section>
            )}
          </>
        )
      )}
    </main>
  );
}

function ManagerSummary({ orders }: { orders: Parameters<typeof kpis>[0] }) {
  const month = kpis(inPeriod(orders, 30));
  const late = needsAttention(orders);
  return (
    <section className="section">
      <div className="tiles">
        <div className="tile">
          <span className="tile__label">Pedidos en los últimos 30 días</span>
          <span className="tile__value">{month.orders}</span>
        </div>
        <div className="tile">
          <span className="tile__label">Facturado en 30 días</span>
          <span className="tile__value">{formatMoney(month.amount)}</span>
        </div>
        <div className={`tile ${late.length ? 'tile--warn' : ''}`}>
          <span className="tile__label">Pedidos demorados</span>
          <span className="tile__value">{late.length}</span>
        </div>
      </div>
      <a href="#/tablero" className="big-cta big-cta--secondary">
        <BarChart3 size={40} aria-hidden />
        <span>
          <strong>Ver el tablero completo</strong>
          <span>Gráficos, tiempos por etapa y pedidos que necesitan atención</span>
        </span>
        <ArrowRight size={32} aria-hidden />
      </a>
    </section>
  );
}
