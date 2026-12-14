import { useState, type ReactNode } from 'react';
import { Menu, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { TextSizeControl } from './TextSizeControl';

const NAV = [
  ['#/', 'Inicio'],
  ['#/#como-funciona', 'Cómo funciona'],
  ['#/#transparencia', 'Transparencia'],
  ['#/planes', 'Precios'],
  ['#/docs', 'Documentación'],
] as const;

/** Shell for public pages: landing, pricing, docs, legal, sign-in. */
export function PublicLayout({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const [open, setOpen] = useState(false);

  const goSection = (href: string) => (e: React.MouseEvent) => {
    const [, id] = href.split('#/#');
    if (!id) return;
    e.preventDefault();
    setOpen(false);
    if (!/^#\/?$/.test(location.hash) && location.hash !== '') {
      location.hash = '#/';
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 80);
    } else document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="public">
      <header className="pub-header">
        <div className="container pub-header__bar">
          <a href="#/" className="brand" aria-label="Smart Orders, ir al inicio">
            <span className="brand__mark" aria-hidden>
              <ShieldCheck size={26} />
            </span>
            <span className="brand__name">Smart Orders</span>
          </a>
          <nav className={`pub-nav ${open ? 'is-open' : ''}`} aria-label="Principal">
            {NAV.map(([href, label]) => (
              <a key={href} href={href} onClick={goSection(href)}>
                {label}
              </a>
            ))}
            <div className="pub-nav__cta">
              {session ? (
                <a className="btn btn--primary" href="#/">
                  Ir a mi cuenta
                </a>
              ) : (
                <>
                  <a className="btn btn--ghost" href="#/ingresar">
                    Ingresar
                  </a>
                  <a className="btn btn--primary" href="#/registro">
                    Probar gratis
                  </a>
                </>
              )}
            </div>
          </nav>
          <button className="icon-btn pub-menu" aria-expanded={open} aria-label={open ? 'Cerrar menú' : 'Abrir menú'} onClick={() => setOpen((v) => !v)}>
            {open ? <X size={30} /> : <Menu size={30} />}
          </button>
        </div>
      </header>

      <div id="main" tabIndex={-1}>
        {children}
      </div>

      <footer className="pub-footer">
        <div className="container pub-footer__grid">
          <div>
            <span className="brand">
              <span className="brand__mark" aria-hidden>
                <ShieldCheck size={22} />
              </span>
              <span className="brand__name">Smart Orders</span>
            </span>
            <p className="muted">Pedidos claros, firmados y sin discusiones.</p>
            <TextSizeControl />
          </div>
          <div>
            <h2>Producto</h2>
            <a href="#/#como-funciona" onClick={goSection('#/#como-funciona')}>
              Cómo funciona
            </a>
            <a href="#/planes">Precios</a>
            <a href="#/demo">Probar la demo</a>
          </div>
          <div>
            <h2>Documentación</h2>
            <a href="#/docs/arquitectura">Cómo está hecho</a>
            <a href="#/docs/transparencia">Blockchain y transparencia</a>
            <a href="#/docs/verificar">Verificar un comprobante</a>
            <a href="#/docs/seguridad">Seguridad</a>
            <a href="#/docs/api">API</a>
          </div>
          <div>
            <h2>Legal</h2>
            <a href="#/legal/terminos">Términos y condiciones</a>
            <a href="#/legal/privacidad">Privacidad</a>
            <a href="#/legal/baja">Botón de baja</a>
            <a href="#/legal/consumidor">Defensa del consumidor</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
