import { Home, ListOrdered, PlusCircle, BarChart3, LogOut, ShieldCheck, LifeBuoy, CreditCard, Users, Building2, UserRound, ScrollText } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useOrders } from '@/hooks/useOrders';
import { ROLE_LABEL } from '@/domain/copy';
import { TextSizeControl } from './TextSizeControl';

export function Header({ section }: { section: string }) {
  const { session, role, logout } = useAuth();
  const { pending } = useOrders();
  if (!session || !role) return null;
  const links = session.identity._links;
  const onlyCustomer = session.identity.roles.every((r) => r === 'customer');

  // Navigation is driven by the identity's links (HATEOAS), not by role checks.
  const items = [
    { key: '', href: '#/', label: 'Inicio', icon: Home, show: true, badge: 0 },
    { key: 'pedidos', href: '#/pedidos', label: onlyCustomer ? 'Mis pedidos' : 'Pedidos', icon: ListOrdered, show: !!links.orders, badge: pending },
    { key: 'nuevo', href: '#/nuevo', label: 'Hacer un pedido', short: 'Pedir', icon: PlusCircle, show: !!links['create-order'], badge: 0 },
    { key: 'tablero', href: '#/tablero', label: 'Tablero', icon: BarChart3, show: !!links.analytics, badge: 0 },
    { key: 'historial', href: '#/historial', label: 'Historial', icon: ScrollText, show: !!links.audit, badge: 0 },
    { key: 'plataforma', href: '#/plataforma', label: 'Plataforma', icon: Building2, show: !!links.platform, badge: 0 },
    { key: 'equipo', href: '#/equipo', label: 'Equipo', icon: Users, show: !!links.team, badge: 0 },
    { key: 'plan', href: '#/plan', label: 'Mi plan', icon: CreditCard, show: !!links.billing, badge: 0 },
    { key: 'ayuda', href: '#/ayuda', label: 'Ayuda', icon: LifeBuoy, show: true, badge: 0 },
  ].filter((i) => i.show);

  const active = (key: string) => section === key || (key === 'plan' && ['checkout', 'factura'].includes(section));

  const renderItems = (variant: 'top' | 'bottom') =>
    // Phones get at most 5 big tabs; the rest stays reachable from Inicio and the top bar.
    (variant === 'bottom' ? items.filter((i) => i.key !== 'ayuda' || items.length <= 5).slice(0, 5) : items).map((i) => (
      <a
        key={i.key}
        href={i.href}
        className={`${variant === 'top' ? 'nav__item' : 'tabbar__item'} ${active(i.key) ? 'is-active' : ''}`}
        aria-current={active(i.key) ? 'page' : undefined}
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
            <a href="#/perfil" className={`user-chip ${section === 'perfil' ? 'is-active' : ''}`} aria-label={`Mi perfil: ${session.identity.name}`}>
              <UserRound size={22} aria-hidden className="user-chip__icon" />
              <span className="user-chip__text">
                <span className="user-chip__name">{session.identity.name}</span>
                <span className="user-chip__role">
                  {session.identity.organization ? `${ROLE_LABEL[role]} · ${session.identity.organization.name}` : ROLE_LABEL[role]}
                </span>
              </span>
            </a>
            <button className="btn btn--ghost" onClick={() => logout()}>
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
