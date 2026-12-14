import type { ReactNode } from 'react';

/**
 * Public technical documentation: everything technical lives here so the
 * product itself can stay free of jargon.
 */

const PROGRAM_ID = 'GHzEHaJZEzznRU8H8gBLMTFKPnhcWvZQWddzK9DHkRP';

type Section = { id: string; title: string; body: ReactNode };

const SECTIONS: Section[] = [
  {
    id: 'arquitectura',
    title: 'Cómo está hecho',
    body: (
      <>
        <p>Smart Orders tiene tres capas, cada una con una sola responsabilidad:</p>
        <div className="arch" aria-label="Diagrama de arquitectura">
          <div className="arch__box">
            <strong>Aplicación web</strong>
            <span>Lo que ves. Solo muestra estados y botones; no decide reglas.</span>
          </div>
          <span className="arch__arrow" aria-hidden>
            →
          </span>
          <div className="arch__box">
            <strong>Gateway + servicios</strong>
            <span>Verifica identidad y permisos, valida cada paso y orquesta.</span>
          </div>
          <span className="arch__arrow" aria-hidden>
            →
          </span>
          <div className="arch__box">
            <strong>Blockchain (Solana)</strong>
            <span>La verdad: guarda los sellos que nadie puede modificar.</span>
          </div>
        </div>
        <ul>
          <li>
            <strong>La web habla solo con el Gateway por HTTP.</strong> Nunca con la blockchain. Las acciones posibles llegan como enlaces (HATEOAS): si un botón aparece es porque el
            servidor lo permite para vos y para ese pedido.
          </li>
          <li>
            <strong>El backend es un orquestador verificable</strong> (NestJS): autenticación, autorización por permisos, validación del flujo y acceso a la red a través de un puerto
            reemplazable.
          </li>
          <li>
            <strong>La blockchain es infraestructura</strong>, no lógica de negocio visible: un programa Anchor que repite las mismas reglas del flujo y rechaza transiciones inválidas.
          </li>
        </ul>
        <p>
          Las decisiones de diseño están registradas como ADRs en el repositorio (<code>docs/architecture/adr</code>).
        </p>
      </>
    ),
  },
  {
    id: 'transparencia',
    title: 'Blockchain y transparencia',
    body: (
      <>
        <p>
          Cada pedido es una <strong>máquina de estados</strong>: <code>Created → Paid → Shipping → Delivered → Received</code>. Cada transición la firma quien es responsable de ese
          paso:
        </p>
        <table className="table">
          <thead>
            <tr>
              <th>Paso</th>
              <th>Lo firma</th>
              <th>Regla en la red</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Crear pedido</td>
              <td>Cliente</td>
              <td>
                <code>create_order</code> · cuenta PDA <code>[&quot;order&quot;, cliente, id]</code>
              </td>
            </tr>
            <tr>
              <td>Pagado</td>
              <td>Finanzas</td>
              <td>
                <code>mark_paid</code> · solo si está en <code>Created</code> y firma la wallet de finanzas del pedido
              </td>
            </tr>
            <tr>
              <td>En camino / Entregado</td>
              <td>Logística</td>
              <td>
                <code>mark_shipping</code>, <code>mark_delivered</code>
              </td>
            </tr>
            <tr>
              <td>Recibido</td>
              <td>Cliente</td>
              <td>
                <code>mark_received</code>
              </td>
            </tr>
          </tbody>
        </table>
        <p>
          Programa en Solana: <code className="break">{PROGRAM_ID}</code> (red de pruebas <em>devnet</em> durante la prueba de concepto).
        </p>
        <h3>¿Por qué no se ve en la aplicación?</h3>
        <p>
          Porque las personas no necesitan saberlo. Cada usuario tiene una identidad de firma que la plataforma administra detrás de su email (o su propia billetera, si la quiere usar), y la
          plataforma paga las comisiones de la red. En pantalla solo aparece «sellado» y un código de verificación.
        </p>
        <h3>Costos de red</h3>
        <ul>
          <li>Comisión por transacción: 5.000 lamports (0,000005 SOL). Un pedido completo usa 5 transacciones.</li>
          <li>
            Depósito de almacenamiento (<em>rent</em>) por cuenta de pedido: 4.711.920 lamports ≈ 0,0047 SOL. Es recuperable cerrando la cuenta cuando el pedido termina y pasa el período de
            retención.
          </li>
        </ul>
        <h3>Privacidad</h3>
        <p>
          Objetivo de producción: en la red se registra una <strong>huella (hash)</strong> del pedido y de cada paso, no los datos comerciales. La versión de prueba de concepto todavía
          guarda título, detalle y monto en la cuenta; ese cambio está en la hoja de ruta antes del lanzamiento.
        </p>
      </>
    ),
  },
  {
    id: 'verificar',
    title: 'Cómo verificar un comprobante',
    body: (
      <>
        <p>Cualquier persona puede comprobar un paso sin pedirnos permiso:</p>
        <ol className="steps-list">
          <li>Abrí el pedido y tocá «Ver comprobantes». Copiá el código de verificación del paso.</li>
          <li>
            Pegalo en un explorador público de Solana (por ejemplo <em>Solana Explorer</em> o <em>Solscan</em>), eligiendo la red correspondiente.
          </li>
          <li>
            Revisá que la transacción llame al programa <code className="break">{PROGRAM_ID}</code> con la instrucción del paso (por ejemplo <code>mark_paid</code>) y que la haya firmado la
            cuenta responsable.
          </li>
          <li>La fecha y hora del bloque es el sello de tiempo: no se puede cambiar.</li>
        </ol>
        <p className="muted">En el modo de prueba de la web, los códigos son de ejemplo y no existen en la red.</p>
      </>
    ),
  },
  {
    id: 'seguridad',
    title: 'Seguridad',
    body: (
      <ul>
        <li>
          <strong>Solo entra quien tiene que entrar:</strong> las empresas se crean con registro; el resto de las personas entra únicamente por invitación de quien administra (enlace de un
          solo uso, vence en 7 días).
        </li>
        <li>
          <strong>Contraseñas:</strong> mínimo 10 caracteres con letras y números; se guardan con <em>scrypt</em> y sal individual, nunca en texto claro.
        </li>
        <li>
          <strong>Bloqueo por intentos:</strong> 5 intentos fallidos bloquean el ingreso 15 minutos. El mensaje de error es el mismo exista o no el email.
        </li>
        <li>
          <strong>Sesiones:</strong> tokens firmados (HS256) que vencen a las 8 horas. Cambiar la contraseña, cambiar permisos o quitar el acceso cierra las sesiones al instante.
        </li>
        <li>
          <strong>Permisos por persona</strong> (cliente, finanzas, logística, gerencia, administración), verificados en el servidor en cada pedido; la web solo muestra lo que el servidor
          habilita.
        </li>
        <li>
          <strong>Aislamiento entre empresas:</strong> cada consulta se filtra por empresa y por participación en el pedido.
        </li>
        <li>
          <strong>Pagos:</strong> se procesan en la página segura del proveedor de pagos. No vemos ni guardamos datos de tarjetas.
        </li>
        <li>
          <strong>Gateway:</strong> cabeceras de seguridad (CSP, X-Frame-Options, nosniff, no-referrer), CORS restringido y enrutamiento solo a los servicios conocidos.
        </li>
      </ul>
    ),
  },
  {
    id: 'permisos',
    title: 'Permisos',
    body: (
      <table className="table">
        <thead>
          <tr>
            <th>Permiso</th>
            <th>Puede</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Cliente</td>
            <td>Hacer pedidos, ver los suyos y confirmar la recepción.</td>
          </tr>
          <tr>
            <td>Finanzas</td>
            <td>Ver los pedidos donde cobra y confirmar pagos.</td>
          </tr>
          <tr>
            <td>Logística</td>
            <td>Ver los pedidos que envía y marcar despacho y entrega.</td>
          </tr>
          <tr>
            <td>Gerencia</td>
            <td>Ver todos los pedidos de la empresa y el tablero (solo lectura).</td>
          </tr>
          <tr>
            <td>Administración</td>
            <td>Plan, pagos, facturas, invitar personas y cambiar permisos.</td>
          </tr>
        </tbody>
      </table>
    ),
  },
  {
    id: 'api',
    title: 'API',
    body: (
      <>
        <p>
          API HTTP con JSON y enlaces HATEOAS. Autenticación con <code>Authorization: Bearer &lt;token&gt;</code>. Errores: <code>{'{ error: { code, message } }'}</code>.
        </p>
        <table className="table">
          <thead>
            <tr>
              <th>Método</th>
              <th>Ruta</th>
              <th>Para qué</th>
            </tr>
          </thead>
          <tbody>
            {[
              ['POST', '/auth/register', 'Crear empresa y cuenta (prueba de 14 días)'],
              ['POST', '/auth/login/password', 'Ingresar con email y contraseña'],
              ['GET', '/auth/challenge', 'Desafío para ingreso con billetera'],
              ['POST', '/auth/login', 'Ingresar firmando con billetera (ed25519)'],
              ['POST', '/auth/invite/accept', 'Aceptar una invitación'],
              ['GET · PATCH', '/identity/me', 'Mi identidad, permisos y enlaces · editar perfil'],
              ['POST', '/identity/me/password', 'Cambiar contraseña'],
              ['GET · POST · PATCH · DELETE', '/org/members', 'Equipo y permisos (administración)'],
              ['GET · POST', '/orders', 'Listar · crear pedidos'],
              ['POST', '/orders/:id/mark-paid …', 'Avanzar un paso (si el enlace está presente)'],
              ['GET', '/billing/subscription', 'Plan, uso y gasto (administración)'],
              ['POST', '/billing/checkout', 'Iniciar pago en la pasarela'],
            ].map(([m, r, d]) => (
              <tr key={r}>
                <td>
                  <code>{m}</code>
                </td>
                <td>
                  <code>{r}</code>
                </td>
                <td>{d}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted">
          Contrato completo en el repositorio: <code>docs/contracts/orders.frontend.contract.json</code>.
        </p>
      </>
    ),
  },
  {
    id: 'estado',
    title: 'Estado del proyecto',
    body: (
      <table className="table">
        <thead>
          <tr>
            <th>Parte</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Programa on-chain con reglas por rol</td>
            <td>Funciona en devnet</td>
          </tr>
          <tr>
            <td>Backend: ingreso con email o billetera, permisos, equipo, pedidos</td>
            <td>Funciona, con PostgreSQL (sin base configurada, en memoria)</td>
          </tr>
          <tr>
            <td>Conexión backend ↔ blockchain</td>
            <td>Pendiente (hoy los sellos los simula un adaptador)</td>
          </tr>
          <tr>
            <td>Pagos y facturación</td>
            <td>Interfaz y flujo listos con pasarela de prueba; falta conectar el proveedor real</td>
          </tr>
          <tr>
            <td>Guardar solo huellas en la red y recuperar depósitos</td>
            <td>Pendiente antes del lanzamiento</td>
          </tr>
        </tbody>
      </table>
    ),
  },
];

export function DocsPage({ section }: { section?: string }) {
  const current = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0];
  return (
    <main className="container page docs">
      <h1 className="page__title">Documentación</h1>
      <p className="lead">Todo lo técnico, para quien quiera saber cómo funciona por dentro.</p>
      <div className="docs__grid">
        <nav className="docs__nav" aria-label="Secciones de la documentación">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#/docs/${s.id}`} className={s.id === current.id ? 'is-active' : ''} aria-current={s.id === current.id ? 'page' : undefined}>
              {s.title}
            </a>
          ))}
        </nav>
        <article className="card docs__body">
          <h2>{current.title}</h2>
          {current.body}
        </article>
      </div>
    </main>
  );
}
