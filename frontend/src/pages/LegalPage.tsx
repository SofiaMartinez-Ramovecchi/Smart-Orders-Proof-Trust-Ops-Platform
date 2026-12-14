import type { ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';

/**
 * Legal texts — DRAFT TEMPLATES. They must be reviewed by a lawyer and
 * completed with the company's data before going live. Placeholders are
 * shown in [BRACKETS].
 */

const COMPANY = '[RAZÓN SOCIAL]';
const CUIT = '[CUIT]';
const ADDRESS = '[DOMICILIO LEGAL]';
const CONTACT = '[EMAIL DE CONTACTO]';
const UPDATED = '[FECHA DE ÚLTIMA ACTUALIZACIÓN]';

type Doc = { id: string; title: string; body: ReactNode };

const DOCS: Doc[] = [
  {
    id: 'terminos',
    title: 'Términos y condiciones',
    body: (
      <>
        <p className="muted">Última actualización: {UPDATED}</p>
        <h3>1. Quiénes somos</h3>
        <p>
          Smart Orders es un servicio de {COMPANY} (CUIT {CUIT}), con domicilio en {ADDRESS}. Contacto: {CONTACT}.
        </p>
        <h3>2. Qué ofrecemos</h3>
        <p>
          Una plataforma web para registrar y seguir pedidos entre clientes, áreas de finanzas y logística, donde cada paso confirmado queda registrado con fecha, hora y responsable en un
          registro público e inalterable (blockchain), y un tablero de indicadores.
        </p>
        <h3>3. Cuentas y acceso</h3>
        <ul>
          <li>Para crear una cuenta tenés que ser mayor de edad y tener facultades para representar a la empresa que registrás.</li>
          <li>Sos responsable de mantener tu contraseña en secreto y de las acciones hechas con tu cuenta.</li>
          <li>Quien administra la empresa decide quién entra y qué permisos tiene; puede quitar el acceso en cualquier momento.</li>
        </ul>
        <h3>4. Registros inalterables</h3>
        <p>
          Los pasos confirmados se registran de forma permanente y no pueden borrarse ni modificarse, ni siquiera por nosotros. Antes de confirmar un paso te pedimos que lo revises. Esta
          característica es esencial del servicio.
        </p>
        <h3>5. Planes, precios y pagos</h3>
        <ul>
          <li>Los precios se expresan en dólares estadounidenses más impuestos y se publican en la página de precios.</li>
          <li>La prueba gratuita dura 14 días y no requiere medio de pago.</li>
          <li>Las suscripciones se renuevan automáticamente al final de cada período (mensual o anual) hasta que te des de baja.</li>
          <li>Los pedidos que excedan los incluidos en el plan se facturan al precio de pedido extra vigente.</li>
          <li>Los pagos se procesan a través de un proveedor de pagos externo; no almacenamos datos de tarjetas.</li>
          <li>[POLÍTICA DE TIPO DE CAMBIO PARA PAGOS EN PESOS — COMPLETAR]</li>
        </ul>
        <h3>6. Baja y arrepentimiento</h3>
        <p>
          Podés darte de baja en cualquier momento desde «Mi plan» con el botón «Dar de baja», sin otros trámites. Ver también{' '}
          <a href="#/legal/baja">Botón de baja</a> y <a href="#/legal/consumidor">Defensa del consumidor</a>.
        </p>
        <h3>7. Uso aceptable</h3>
        <p>No se puede usar el servicio para actividades ilícitas, para registrar información falsa a sabiendas ni para intentar acceder a datos de otras empresas.</p>
        <h3>8. Disponibilidad y responsabilidad</h3>
        <p>
          Trabajamos para que el servicio esté disponible siempre, pero puede haber interrupciones por mantenimiento o causas ajenas (incluida la red blockchain). [LIMITACIÓN DE
          RESPONSABILIDAD Y SLA — REDACTAR CON ASESORAMIENTO LEGAL]
        </p>
        <h3>9. Tus datos al terminar</h3>
        <p>Podés exportar tus pedidos en una planilla. Los registros públicos permanecen, pero no contienen datos comerciales privados (ver Privacidad).</p>
        <h3>10. Cambios</h3>
        <p>Si cambiamos estos términos te avisamos por email con al menos 30 días de anticipación.</p>
        <h3>11. Ley aplicable</h3>
        <p>Estos términos se rigen por las leyes de la República Argentina. [JURISDICCIÓN — COMPLETAR]</p>
      </>
    ),
  },
  {
    id: 'privacidad',
    title: 'Política de privacidad',
    body: (
      <>
        <p className="muted">Última actualización: {UPDATED}</p>
        <h3>Responsable</h3>
        <p>
          {COMPANY} (CUIT {CUIT}), {ADDRESS}. Contacto para datos personales: {CONTACT}.
        </p>
        <h3>Qué datos tratamos</h3>
        <ul>
          <li>Datos de cuenta: nombre, email, empresa, permisos.</li>
          <li>Datos de los pedidos que cargás: descripción, monto, participantes y fechas de cada paso.</li>
          <li>Datos de facturación: razón social, CUIT/CUIL, condición frente al IVA, email.</li>
          <li>Datos técnicos mínimos para seguridad (por ejemplo, intentos de ingreso fallidos).</li>
        </ul>
        <h3>Para qué los usamos</h3>
        <p>Para prestar el servicio, facturar, dar soporte, proteger las cuentas y cumplir obligaciones legales. No vendemos datos personales.</p>
        <h3>Registro público (blockchain)</h3>
        <p>
          En la red pública se registra una huella digital (hash) de cada pedido y de cada paso, no los datos comerciales ni personales. [VERIFICAR CON EL ESTADO DE LA IMPLEMENTACIÓN ANTES DE
          PUBLICAR]
        </p>
        <h3>Con quién los compartimos</h3>
        <ul>
          <li>Proveedores de hosting e infraestructura. [LISTAR]</li>
          <li>El proveedor de pagos, solo para cobrar. [NOMBRE]</li>
          <li>Autoridades, cuando la ley lo exija.</li>
        </ul>
        <h3>Almacenamiento en tu navegador</h3>
        <p>
          Usamos almacenamiento local solo para que funcione el servicio: mantener tu sesión abierta y recordar preferencias como el tamaño de letra. No usamos cookies de publicidad ni de
          seguimiento.
        </p>
        <h3>Tus derechos</h3>
        <p>
          Podés pedir acceso, rectificación, actualización o supresión de tus datos personales escribiendo a {CONTACT}, conforme a la Ley 25.326 de Protección de Datos Personales.
        </p>
        <p className="legal-legend">
          La Agencia de Acceso a la Información Pública, en su carácter de órgano de control de la Ley 25.326, tiene la atribución de atender las denuncias y reclamos que interpongan
          quienes resulten afectados en sus derechos por incumplimiento de las normas vigentes en materia de protección de datos personales.
        </p>
      </>
    ),
  },
  {
    id: 'baja',
    title: 'Botón de baja',
    body: (
      <>
        <p>Darte de baja es tan fácil como suscribirte:</p>
        <ol className="steps-list">
          <li>Ingresá con tu cuenta de administración.</li>
          <li>Entrá a «Mi plan».</li>
          <li>Tocá «Dar de baja mi plan» y confirmá.</li>
        </ol>
        <p>
          Te confirmamos la baja en pantalla y por email. Si tenías un período pago, podés seguir usando el servicio hasta su fin y no se cobra más. Si estabas en la prueba gratis,
          termina en ese momento.
        </p>
        <p>
          <a className="btn btn--primary btn--lg" href="#/plan">
            Ir a Mi plan
          </a>
        </p>
        <p className="muted">[VERIFICAR REQUISITOS DE LA NORMATIVA DE DEFENSA DEL CONSUMIDOR VIGENTE SOBRE «BOTÓN DE BAJA», P. EJ. RES. SC 316/2018]</p>
      </>
    ),
  },
  {
    id: 'consumidor',
    title: 'Defensa del consumidor',
    body: (
      <>
        <p>
          Cuando contratás como consumidor, tenés los derechos que establece la Ley 24.240 de Defensa del Consumidor y sus normas complementarias.
        </p>
        <h3>Arrepentimiento</h3>
        <p>
          Si contrataste a distancia, podés revocar la contratación dentro de los 10 días corridos, sin costo ni explicación, escribiendo a {CONTACT}. [EVALUAR «BOTÓN DE ARREPENTIMIENTO»
          SEGÚN NORMATIVA VIGENTE, P. EJ. RES. SCI 424/2020]
        </p>
        <h3>Reclamos</h3>
        <p>
          Escribinos a {CONTACT}. También podés iniciar un reclamo en la Ventanilla Federal Única de Reclamos de Defensa del Consumidor del Gobierno de la República Argentina.
        </p>
      </>
    ),
  },
];

export function LegalPage({ section }: { section?: string }) {
  const current = DOCS.find((d) => d.id === section) ?? DOCS[0];
  return (
    <main className="container page docs">
      <h1 className="page__title">Legal</h1>
      <div className="alert alert--warn" role="note">
        <AlertTriangle size={24} aria-hidden /> Borrador de plantilla: requiere revisión de un abogado y completar los datos entre [CORCHETES] antes de publicarse.
      </div>
      <div className="docs__grid">
        <nav className="docs__nav" aria-label="Documentos legales">
          {DOCS.map((d) => (
            <a key={d.id} href={`#/legal/${d.id}`} className={d.id === current.id ? 'is-active' : ''} aria-current={d.id === current.id ? 'page' : undefined}>
              {d.title}
            </a>
          ))}
        </nav>
        <article className="card docs__body legal">
          <h2>{current.title}</h2>
          {current.body}
        </article>
      </div>
    </main>
  );
}
