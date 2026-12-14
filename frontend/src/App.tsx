import { lazy, Suspense } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useRoute } from '@/hooks/useRoute';
import { Header } from '@/components/Header';
import { DemoBanner } from '@/components/DemoBanner';
import { LoginPage } from '@/pages/LoginPage';
import { HomePage } from '@/pages/HomePage';
import { OrdersPage } from '@/pages/OrdersPage';
import { OrderDetailPage } from '@/pages/OrderDetailPage';
import { NewOrderPage } from '@/pages/NewOrderPage';
import { HelpPage } from '@/pages/HelpPage';
import { PricingPage } from '@/pages/PricingPage';

const DashboardPage = lazy(() => import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));

export function App() {
  const { session } = useAuth();
  const [section = 'inicio', id] = useRoute();

  if (!session) {
    return (
      <>
        <DemoBanner />
        {section === 'planes' ? <PricingPage /> : <LoginPage />}
      </>
    );
  }

  const links = session.identity._links;
  let page;
  if (section === 'pedidos' && id) page = <OrderDetailPage key={id} id={id} />;
  else if (section === 'pedidos') page = <OrdersPage />;
  else if (section === 'nuevo' && links['create-order']) page = <NewOrderPage />;
  else if (section === 'tablero' && links.analytics) page = (
      <Suspense fallback={<p className="container page loading">Preparando el tablero…</p>}>
        <DashboardPage />
      </Suspense>
    );
  else if (section === 'ayuda') page = <HelpPage />;
  else if (section === 'planes') page = <PricingPage />;
  else page = <HomePage />;

  return (
    <>
      <a
        href="#/"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        Saltar al contenido
      </a>
      <DemoBanner />
      <Header section={section} />
      <div id="main" tabIndex={-1}>
        {page}
      </div>
    </>
  );
}
