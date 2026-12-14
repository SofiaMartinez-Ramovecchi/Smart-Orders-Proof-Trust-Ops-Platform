import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { Lock } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useRoute } from '@/hooks/useRoute';
import { Header } from '@/components/Header';
import { DemoBanner } from '@/components/DemoBanner';
import { PublicLayout } from '@/components/PublicLayout';
import { LandingPage } from '@/pages/LandingPage';
import { DemoPage, ForgotPasswordPage, InvitePage, SignInPage, SignUpPage } from '@/pages/AuthPages';
import { DocsPage } from '@/pages/DocsPage';
import { LegalPage } from '@/pages/LegalPage';
import { HomePage } from '@/pages/HomePage';
import { OrdersPage } from '@/pages/OrdersPage';
import { OrderDetailPage } from '@/pages/OrderDetailPage';
import { NewOrderPage } from '@/pages/NewOrderPage';
import { HelpPage } from '@/pages/HelpPage';
import { PricingPage } from '@/pages/PricingPage';
import { ProfilePage, TeamPage } from '@/pages/AccountPages';
import { AuditPage } from '@/pages/AuditPage';

// Heavy pages (charts) load on demand.
const DashboardPage = lazy(() => import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const PlatformPage = lazy(() => import('@/pages/PlatformPage').then((m) => ({ default: m.PlatformPage })));
const billing = () => import('@/pages/BillingPages');
const BillingPage = lazy(() => billing().then((m) => ({ default: m.BillingPage })));
const CheckoutPage = lazy(() => billing().then((m) => ({ default: m.CheckoutPage })));
const CheckoutResultPage = lazy(() => billing().then((m) => ({ default: m.CheckoutResultPage })));
const TestPaymentPage = lazy(() => billing().then((m) => ({ default: m.TestPaymentPage })));
const InvoicePage = lazy(() => billing().then((m) => ({ default: m.InvoicePage })));

/** Pages anyone can see, with or without an account. */
function publicPage(section: string, id?: string) {
  switch (section) {
    case 'planes':
      return <PricingPage />;
    case 'docs':
      return <DocsPage section={id} />;
    case 'legal':
      return <LegalPage section={id} />;
    case 'invitacion':
      return <InvitePage />;
    default:
      return null;
  }
}

function ForbiddenPage() {
  return (
    <main className="container page page--narrow">
      <section className="card empty">
        <Lock size={48} aria-hidden />
        <h1 className="page__title">No tenés acceso a esta sección</h1>
        <p>Si creés que deberías verla, pedile a quien administra tu empresa que te dé el permiso desde «Equipo».</p>
        <a className="btn btn--primary btn--lg" href="#/">
          Ir al inicio
        </a>
      </section>
    </main>
  );
}

const Loading = () => <p className="container page loading">Cargando…</p>;

export function App() {
  const { session } = useAuth();
  const [section = '', id] = useRoute();

  // Signed-in people who land on sign-in/sign-up go to their home.
  useEffect(() => {
    if (session && ['ingresar', 'registro', 'demo', 'recuperar'].includes(section)) location.hash = '#/';
  }, [session, section]);

  if (!session) {
    let page = publicPage(section, id);
    if (!page) {
      if (section === '') page = <LandingPage />;
      else if (section === 'registro') page = <SignUpPage />;
      else if (section === 'recuperar') page = <ForgotPasswordPage />;
      else if (section === 'demo') page = <DemoPage />;
      // Any private address without a session asks to sign in.
      else page = <SignInPage />;
    }
    return (
      <>
        <DemoBanner />
        <PublicLayout>{page}</PublicLayout>
      </>
    );
  }

  const links = session.identity._links;
  const guard = (allowed: unknown, el: ReactNode) => (allowed ? el : <ForbiddenPage />);

  let page: ReactNode = publicPage(section, id);
  if (!page) {
    switch (section) {
      case 'pedidos':
        page = guard(links.orders, id ? <OrderDetailPage key={id} id={id} /> : <OrdersPage />);
        break;
      case 'nuevo':
        page = guard(links['create-order'], <NewOrderPage />);
        break;
      case 'tablero':
        page = guard(links.analytics, <DashboardPage />);
        break;
      case 'plan':
        page = guard(links.billing, <BillingPage />);
        break;
      case 'checkout':
        page = guard(links.billing, id === 'resultado' ? <CheckoutResultPage /> : <CheckoutPage />);
        break;
      case 'pago-prueba':
        page = guard(links.billing, <TestPaymentPage />);
        break;
      case 'factura':
        page = guard(links.billing && id, <InvoicePage id={id!} />);
        break;
      case 'historial':
        page = guard(links.audit, <AuditPage />);
        break;
      case 'equipo':
        page = guard(links.team, <TeamPage />);
        break;
      case 'plataforma':
        page = guard(links.platform, <PlatformPage />);
        break;
      case 'perfil':
        page = <ProfilePage />;
        break;
      case 'ayuda':
        page = <HelpPage />;
        break;
      default:
        page = <HomePage />;
    }
  }

  if (section === 'pago-prueba') {
    // The (test) payment page stands alone, like a real provider's hosted page.
    return <Suspense fallback={<Loading />}>{page}</Suspense>;
  }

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
        <Suspense fallback={<Loading />}>{page}</Suspense>
      </div>
    </>
  );
}
