import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Eye,
  Fingerprint,
  Lock,
  ShoppingBag,
  Truck,
  Wallet,
  Hand,
  Clock,
  MessageCircleOff,
  FileCheck2,
  Check,
} from 'lucide-react';
import { OrderSteps } from '@/components/OrderSteps';
import { StatusBadge } from '@/components/StatusBadge';
import type { Order } from '@/domain/types';
import { PLANS } from '@/lib/pricing';

/** A static example order for the hero (illustration only). */
const EXAMPLE: Order = {
  id: 'ejemplo',
  number: 1042,
  title: 'Sillas de oficina',
  details: '',
  amount: 364500,
  status: 'Shipping',
  parties: {
    customer: { wallet: '', name: 'Ferretería Don José' },
    finance: { wallet: '', name: 'Marta' },
    logistics: { wallet: '', name: 'Carlos' },
  },
  timestamps: {
    createdAt: '2026-12-09T10:00:00Z',
    paidAt: '2026-12-10T12:00:00Z',
    shippedAt: '2026-12-11T09:00:00Z',
  },
  proofs: {},
  _links: {},
};

const usd = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export function LandingPage() {
  return (
    <main className="landing">
      {/* ---------- Hero ---------- */}
      <section className="hero">
        <div className="container hero__grid">
          <div className="hero__copy">
            <p className="eyebrow">Para comercios, distribuidoras y sus clientes</p>
            <h1>Pedidos sin discusiones.</h1>
            <p className="lead">
              Cliente, finanzas y logística ven lo mismo, al mismo tiempo. Cada paso queda <strong>sellado con fecha y responsable</strong>, y nadie lo puede cambiar
              después.
            </p>
            <div className="hero__cta">
              <a className="btn btn--primary btn--xl" href="#/registro">
                Probar gratis 14 días <ArrowRight size={24} aria-hidden />
              </a>
              <a className="btn btn--ghost btn--xl" href="#/demo">
                Ver la demo sin registrarme
              </a>
            </div>
            <ul className="hero__checks">
              <li>
                <Check size={20} aria-hidden /> Sin instalar nada
              </li>
              <li>
                <Check size={20} aria-hidden /> Sin tarjeta para probar
              </li>
              <li>
                <Check size={20} aria-hidden /> Te das de baja con un botón
              </li>
            </ul>
          </div>

          <div className="hero__card card" aria-label="Ejemplo de cómo se ve un pedido">
            <div className="hero__card-top">
              <span className="order-card__num">Pedido N.º {EXAMPLE.number}</span>
              <StatusBadge status={EXAMPLE.status} />
            </div>
            <h2 className="order-card__title">{EXAMPLE.title}</h2>
            <p className="muted">{EXAMPLE.parties.customer.name}</p>
            <OrderSteps order={EXAMPLE} />
            <p className="hero__seal">
              <BadgeCheck size={22} aria-hidden /> 3 pasos sellados · nadie los puede modificar
            </p>
          </div>
        </div>
      </section>

      {/* ---------- Problem ---------- */}
      <section className="section-band">
        <div className="container pains">
          <div>
            <MessageCircleOff size={34} aria-hidden />
            <h3>Basta de «¿ya salió?»</h3>
            <p>Cada uno ve en qué paso está su pedido, sin llamar ni mandar mensajes.</p>
          </div>
          <div>
            <FileCheck2 size={34} aria-hidden />
            <h3>Prueba para cada reclamo</h3>
            <p>«Yo pagué», «yo lo entregué»: queda sellado quién hizo qué y cuándo.</p>
          </div>
          <div>
            <Clock size={34} aria-hidden />
            <h3>Menos pedidos trabados</h3>
            <p>Te avisamos qué se demora y quién lo tiene que mover.</p>
          </div>
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section id="como-funciona" className="container landing-section">
        <h2 className="landing-title">Así de simple</h2>
        <ol className="how">
          <li>
            <span className="how__n">1</span>
            <ShoppingBag size={36} aria-hidden />
            <h3>El cliente hace el pedido</h3>
            <p>Escribe qué necesita y cuánto cuesta. Menos de un minuto.</p>
          </li>
          <li>
            <span className="how__n">2</span>
            <Hand size={36} aria-hidden />
            <h3>Cada área toca un botón</h3>
            <p>Finanzas: «Ya recibí el pago». Logística: «Ya lo despaché». El cliente: «Lo recibí bien».</p>
          </li>
          <li>
            <span className="how__n">3</span>
            <BarChart3 size={36} aria-hidden />
            <h3>Todos ven lo mismo</h3>
            <p>Cada paso queda sellado. La gerencia ve los números y lo que se traba.</p>
          </li>
        </ol>
      </section>

      {/* ---------- For whom ---------- */}
      <section className="section-band">
        <div className="container landing-section">
          <h2 className="landing-title">Una pantalla para cada persona</h2>
          <div className="roles">
            <div className="card">
              <ShoppingBag size={30} aria-hidden />
              <h3>Clientes</h3>
              <p>Ven su pedido como un envío de paquete: paso por paso, con fecha.</p>
            </div>
            <div className="card">
              <Wallet size={30} aria-hidden />
              <h3>Finanzas</h3>
              <p>Una lista de pagos por confirmar. Un botón y listo.</p>
            </div>
            <div className="card">
              <Truck size={30} aria-hidden />
              <h3>Logística</h3>
              <p>Qué despachar hoy y qué ya se entregó, sin planillas.</p>
            </div>
            <div className="card">
              <BarChart3 size={30} aria-hidden />
              <h3>Gerencia</h3>
              <p>Ventas, tiempos por paso, cumplimiento y demoras, explicados en palabras.</p>
            </div>
          </div>
          <p className="center landing-note">
            Letra grande, palabras simples y una sola cosa por pantalla: lo diseñamos para que lo use cualquiera, sepa o no de computadoras.
          </p>
        </div>
      </section>

      {/* ---------- Transparency ---------- */}
      <section id="transparencia" className="container landing-section transparency">
        <h2 className="landing-title">Transparencia que se puede comprobar</h2>
        <p className="lead center-block">
          Funciona como un <strong>escribano digital que nunca duerme</strong>: cada vez que alguien confirma un paso, queda un sello con la fecha, la hora y quién
          fue. Esos sellos se guardan en una <strong>blockchain</strong>, un registro público copiado en miles de computadoras del mundo.
        </p>
        <div className="pillars">
          <div>
            <Lock size={32} aria-hidden />
            <h3>Nadie lo puede cambiar</h3>
            <p>Ni tu proveedor, ni tu cliente, ni nosotros. Una vez sellado, queda así para siempre.</p>
          </div>
          <div>
            <Eye size={32} aria-hidden />
            <h3>Cualquiera lo puede verificar</h3>
            <p>Cada paso tiene un código de verificación. Con él, un tercero (un contador, un abogado) puede comprobarlo sin pedirnos permiso.</p>
          </div>
          <div>
            <Fingerprint size={32} aria-hidden />
            <h3>Tus datos no quedan expuestos</h3>
            <p>En el registro público va una huella digital del pedido, no tus precios ni los nombres de tus clientes.</p>
          </div>
          <div>
            <BadgeCheck size={32} aria-hidden />
            <h3>Sin saber de tecnología</h3>
            <p>No necesitás billeteras, criptomonedas ni nada raro. Entrás con tu email y nosotros pagamos el costo de la red.</p>
          </div>
        </div>
        <p className="center">
          <a className="link-btn" href="#/docs/transparencia">
            Leé los detalles técnicos <ArrowRight size={18} aria-hidden />
          </a>
        </p>
      </section>

      {/* ---------- Pricing teaser ---------- */}
      <section className="section-band">
        <div className="container landing-section">
          <h2 className="landing-title">Precios simples</h2>
          <div className="mini-plans">
            {PLANS.map((p) => (
              <a key={p.id} href="#/planes" className={`card mini-plan ${p.highlighted ? 'mini-plan--featured' : ''}`}>
                <span className="mini-plan__name">{p.name}</span>
                <span className="mini-plan__price">
                  {p.custom ? (
                    'A medida'
                  ) : (
                    <>
                      {usd.format(p.monthlyUsd)}
                      <small> / mes</small>
                    </>
                  )}
                </span>
                <span className="muted">{p.pitch}</span>
              </a>
            ))}
          </div>
          <p className="center">
            <a className="btn btn--ghost btn--lg" href="#/planes">
              Ver planes y calcular cuánto ahorrás
            </a>
          </p>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section className="container landing-section page--narrow">
        <h2 className="landing-title">Preguntas frecuentes</h2>
        <div className="faq">
          {[
            ['¿Tengo que saber de blockchain o tener criptomonedas?', 'No. Entrás con tu email y contraseña, como en cualquier sitio. Todo lo técnico lo hacemos nosotros, incluido el costo de la red.'],
            ['¿Lo puede usar alguien mayor o que no usa computadoras?', 'Sí. Letra grande que se puede agrandar más, botones grandes, palabras simples y siempre te preguntamos antes de guardar algo.'],
            ['¿Qué pasa con mis datos si me doy de baja?', 'Te los llevás en una planilla. Los sellos públicos siguen existiendo (por eso son prueba), pero no contienen tus datos privados.'],
            ['¿Cómo pago?', 'Con tarjeta, a través de una pasarela de pago segura. Nosotros nunca vemos ni guardamos los datos de tu tarjeta.'],
            ['¿Me puedo dar de baja cuando quiera?', 'Sí, con el botón «Dar de baja» en Mi plan. Sin llamadas ni trámites.'],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ---------- Final CTA ---------- */}
      <section className="final-cta">
        <div className="container">
          <h2>Empezá hoy. Los primeros 14 días son gratis.</h2>
          <div className="hero__cta">
            <a className="btn btn--xl btn--light" href="#/registro">
              Crear mi cuenta <ArrowRight size={24} aria-hidden />
            </a>
            <a className="btn btn--xl btn--outline-light" href="#/demo">
              Probar la demo
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
