import { ShieldCheck, ShoppingBag, Wallet, Truck, BarChart3, Loader2, AlertTriangle } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { DEMO_PERSONAS } from '@/api/demo.gateway';
import { DemoWallet } from '@/wallet/demo.wallet';
import { PhantomWallet } from '@/wallet/phantom.wallet';
import { ROLE_DESCRIPTION, ROLE_LABEL } from '@/domain/copy';
import type { Role } from '@/domain/types';
import { TextSizeControl } from '@/components/TextSizeControl';

const ROLE_ICON: Record<Role, typeof ShoppingBag> = {
  customer: ShoppingBag,
  finance: Wallet,
  logistics: Truck,
  manager: BarChart3,
};

const STEP_TEXT = {
  connecting: 'Conectando con tu billetera…',
  signing: 'Esperando tu firma…',
  verifying: 'Verificando que sos vos…',
  idle: '',
};

export function LoginPage() {
  const { login, step, error, gateway } = useAuth();
  const phantom = new PhantomWallet();
  const busy = step !== 'idle';

  return (
    <main className="login">
      <div className="login__top container">
        <span className="brand">
          <span className="brand__mark" aria-hidden>
            <ShieldCheck size={26} />
          </span>
          <span className="brand__name">Smart Orders</span>
        </span>
        <div className="login__top-right">
          <a href="#/planes" className="link-btn">
            Planes y precios
          </a>
          <TextSizeControl />
        </div>
      </div>

      <section className="login__hero container">
        <h1>Tus pedidos, claros y sin discusiones.</h1>
        <p className="lead">
          Cada paso (pago, envío, entrega) queda registrado y firmado por quien lo hizo. Así todos ven lo mismo y nadie lo puede cambiar.
        </p>
      </section>

      <section className="container login__body" aria-live="polite">
        {busy && (
          <div className="login__progress" role="status">
            <Loader2 className="spin" size={28} aria-hidden /> {STEP_TEXT[step]}
          </div>
        )}
        {error && (
          <div className="alert alert--error" role="alert">
            <AlertTriangle size={24} aria-hidden /> {error}
          </div>
        )}

        {gateway.mode === 'demo' ? (
          <>
            <h2 className="login__question">¿Quién sos? Tocá una opción para entrar</h2>
            <div className="persona-grid">
              {DEMO_PERSONAS.map((p) => {
                const Icon = ROLE_ICON[p.role];
                return (
                  <button key={p.wallet} className="persona" disabled={busy} onClick={() => login(new DemoWallet(p.wallet))}>
                    <span className={`persona__icon persona__icon--${p.role}`} aria-hidden>
                      <Icon size={36} />
                    </span>
                    <span className="persona__role">{ROLE_LABEL[p.role]}</span>
                    <span className="persona__name">{p.name}</span>
                    <span className="persona__desc">{ROLE_DESCRIPTION[p.role]}</span>
                  </button>
                );
              })}
            </div>
            <p className="muted center">Es una prueba: no hace falta instalar nada ni tener cuenta.</p>
            <ul className="selling-points" aria-label="Por qué Smart Orders">
              <li>
                <strong>Fácil de verdad.</strong> Botones grandes, palabras simples y una sola cosa por pantalla.
              </li>
              <li>
                <strong>Sin discusiones.</strong> Cada paso queda firmado: pago, envío y entrega.
              </li>
              <li>
                <strong>Números claros.</strong> La gerencia ve qué se traba y quién lo tiene que mover.
              </li>
            </ul>
          </>
        ) : (
          <div className="card login__phantom">
            <h2>Entrá con tu billetera Phantom</h2>
            <p>No usamos contraseñas. Phantom te va a pedir que firmes un mensaje: eso prueba que sos vos.</p>
            {phantom.isAvailable() ? (
              <button className="btn btn--primary btn--xl" disabled={busy} onClick={() => login(phantom)}>
                <Wallet size={26} aria-hidden /> Entrar con Phantom
              </button>
            ) : (
              <div className="alert alert--info">
                No encontramos Phantom en este navegador.{' '}
                <a href="https://phantom.app/download" target="_blank" rel="noreferrer">
                  Instalalo desde phantom.app
                </a>{' '}
                y volvé a abrir esta página.
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
