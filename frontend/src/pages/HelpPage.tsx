import { useAuth } from '@/hooks/useAuth';
import type { Role } from '@/domain/types';
import { ROLE_LABEL } from '@/domain/copy';

const HOW_TO: Record<Role, string[]> = {
  customer: [
    'Tocá «Hacer un pedido», escribí qué necesitás y cuánto cuesta.',
    'Revisá los datos y tocá «Enviar pedido». Listo: ya quedó registrado.',
    'Vas a ver cómo avanza: pagado, en camino, entregado.',
    'Cuando te llegue, entrá y tocá «Sí, lo recibí bien». Con eso el pedido termina.',
  ],
  finance: [
    'En «Inicio» ves los pedidos que esperan tu confirmación de pago.',
    'Cuando el dinero haya llegado, tocá «Ya recibí el pago».',
    'Te vamos a preguntar si estás segura/o. Tocá «Sí, confirmar».',
    'Logística se entera sola y puede despachar.',
  ],
  logistics: [
    'En «Inicio» ves los pedidos pagados que hay que despachar o entregar.',
    'Cuando el pedido sale, tocá «Ya lo despaché».',
    'Cuando llega a destino, tocá «Ya lo entregué».',
    'El cliente confirma que lo recibió y el pedido termina.',
  ],
  manager: [
    'En «Tablero» ves cuántos pedidos hubo, cuánto se vendió y cuánto se tarda.',
    'Elegí el período arriba: 7, 30 o 90 días. Todo se actualiza junto.',
    'Mirá «Pedidos que necesitan atención» para saber qué está trabado y quién lo tiene que mover.',
    'Tocá «Descargar planilla» para abrir los datos en Excel.',
  ],
  admin: [
    'En «Equipo» invitás a las personas de tu empresa y elegís qué puede hacer cada una.',
    'Si alguien deja la empresa, tocá «Quitar acceso»: no puede entrar más desde ese momento.',
    'En «Mi plan» ves cuánto usaste, cuánto vas a pagar y cuánto te ahorra Smart Orders.',
    'Ahí mismo pagás, descargás las facturas o das de baja el plan.',
  ],
  legal: [
    'En «Historial» ves cada paso de cada pedido: quién lo hizo, cuándo y su código de verificación.',
    'Buscá por número de pedido, cliente o persona, y filtrá por fechas.',
    'Abrí un pedido y tocá «Descargar evidencia»: es un archivo con todo el historial y cómo verificarlo.',
    'No podés cambiar nada: tu acceso es solo de lectura. Ese historial nadie lo puede borrar.',
  ],
  owner: [
    'En «Plataforma» ves los ingresos, los clientes y cuánto se gasta en la red.',
    'Mirá «Lo que conviene mirar»: clientes cerca del límite de su plan o con pagos pendientes.',
    'Cambiá el precio de SOL para ver cómo cambian los costos y el margen.',
    'La tabla de clientes muestra el uso de cada uno y cuánto ahorran.',
  ],
};

const FAQ: Array<[string, string]> = [
  [
    '¿Qué pasa si toco un botón sin querer?',
    'No pasa nada: antes de guardar cualquier paso te preguntamos si estás seguro. Si tocás «No, volver», no se guarda nada.',
  ],
  [
    '¿Y si ya confirmé algo por error?',
    'Los pasos confirmados no se pueden borrar: eso es lo que hace que todos confíen en la información. Avisale al responsable de tu empresa para que lo revise.',
  ],
  [
    'Me olvidé la contraseña',
    'En la pantalla de ingreso tocá «Me olvidé la contraseña» y te mandamos un enlace para elegir una nueva. Para cambiarla estando adentro, andá a «Mi perfil».',
  ],
  [
    '¿Qué quiere decir «sellado»?',
    'Cada paso queda guardado con fecha, hora y quién lo hizo, en un registro que nadie puede modificar, ni siquiera nosotros. Sirve de prueba si alguna vez hay una discusión.',
  ],
  [
    'Las letras se ven chicas',
    'Arriba a la derecha tenés «A», «A+» y «A++». Tocá «A++» para agrandar todo. Se recuerda para la próxima vez.',
  ],
];

export function HelpPage() {
  const { role } = useAuth();
  if (!role) return null;
  return (
    <main className="container page page--narrow">
      <h1 className="page__title">Ayuda</h1>

      <section className="card">
        <h2 className="card__title">Cómo se usa ({ROLE_LABEL[role]})</h2>
        <ol className="howto">
          {HOW_TO[role].map((t, i) => (
            <li key={i}>
              <span className="howto__n" aria-hidden>
                {i + 1}
              </span>
              <span>{t}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="card">
        <h2 className="card__title">Preguntas frecuentes</h2>
        <div className="faq">
          {FAQ.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </main>
  );
}
