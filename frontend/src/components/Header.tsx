import { Home, ListOrdered, PlusCircle, BarChart3, LogOut, ShieldCheck, LifeBuoy } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useOrders } from '@/hooks/useOrders';
import { ROLE_LABEL } from '@/domain/copy';
import { TextSizeControl } from './TextSizeControl';

export function Header({ section }: { section: string }) {
  const { session, role, logout } = useAuth();
  const { pending } = useOrders();
  if (!session || !role) return null;
  const links = session.identity._links;

  // Navigation is driven by the identity's links (HATEOAS), not by role checks.
  const items = [
    { key: 'inicio', href: '#/', label: 'Inicio', icon: Home, show: true, badge: 0 },
    {
      key: 'pedidos',
      href: '#/pedidos',
      label: role === 'customer' ? 'Mis pedidos' : 'Pedidos',
      icon: ListOrdered,
      show: !!links.orders,
      badge: pending,
    },
    { key: 'nuevo', href: '#/nuevo', label: 'Hacer un pedido', short: 'Pedir', icon: PlusCircle, show: !!links['create-order'], badge: 0 },
    { key: 'tablero', href: '#/tablero', label: 'Tablero', icon: BarChart3, show: !!links.analytics, badge: 0 },
    { key: 'ayuda', href: '#/ayuda', label: 'Ayuda', icon: LifeBuoy, show: true, badge: 0 },
  ].filter((i) => i.show);

  const renderItems = (variant: 'top' | 'bottom') =>
    items.map((i) => (
      <a
        key={i.key}
        href={i.href}
        className={`${variant === 'top' ? 'nav__item' : 'tabbar__item'} ${section === i.key ? 'is-active' : ''}`}
        aria-current={section === i.key ? 'page' : undefined}
      >
        <span className="nav__icon">
          <i.icon size={variant === 'top' ? 24 : 26} aria-hidden />
          {i.badge > 0 && (
            <span className="nav__badge" aria-label={`${i.badge} pendientes`}>
              {i.badge > 99 ? '99+' : i.badge}
            </span>
          )}
        </span>
        <span>{variant === 'bottom' && i.short ? i.short : i.label}</span>
      </a>
    ));

  return (
    <>
      <header className="header">
        <div className="header__bar container">
          <a href="#/" className="brand" aria-label="Smart Orders, ir al inicio">
            <span className="brand__mark" aria-hidden>
              <ShieldCheck size={26} />
            </span>
            <span className="brand__name">Smart Orders</span>
          </a>
          <div className="header__right">
            <TextSizeControl />
            <div className="user-chip" title={session.identity.id}>
              <span className="user-chip__name">{session.identity.name}</span>
              <span className="user-chip__role">{ROLE_LABEL[role]}</span>
            </div>
            <button className="btn btn--ghost" onClick={logout}>
              <LogOut size={20} aria-hidden /> Salir
            </button>
          </div>
        </div>
        <nav className="nav container" aria-label="Secciones">
          {renderItems('top')}
        </nav>
      </header>
      {/* Phones: big, always-visible tabs at the thumb's reach. */}
      <nav className="tabbar" aria-label="Secciones">
        {renderItems('bottom')}
      </nav>
    </>
  );
}
