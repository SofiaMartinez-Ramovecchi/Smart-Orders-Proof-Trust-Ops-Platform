# Smart Orders frente a los ERP (SAP y similares): qué necesita cada empresa y qué ofrecemos distinto

> Documento de estrategia de producto. Combina tres miradas: negocio (empresas pequeñas, medianas y grandes), arquitectura y blockchain.
> **Estado:** propuesta para discutir. Las funciones marcadas 🧭 no están construidas. Las referencias legales son orientativas y las tiene que validar un abogado.

## 1. La tesis en una frase

**No competimos con SAP en contabilidad ni en sueldos. Competimos en lo que pasa *entre* empresas y áreas** (pedidos, entregas, stock, depósito y logística) y lo hacemos **con prueba imborrable**, a una fracción del costo y del tiempo de implementación.

- Para una pyme que no tiene ERP, Smart Orders *es* su sistema de operaciones.
- Para una empresa que ya tiene SAP, Smart Orders es la **capa de confianza** que lo conecta con clientes, transportistas y proveedores, que nunca van a entrar a su SAP.

## 2. Qué necesita cada tamaño de empresa

| | Pequeña (1–20 personas) | Mediana (20–250) | Grande (250+) |
|---|---|---|---|
| **Dolor principal** | «¿Ya salió?», pedidos por WhatsApp, planillas, reclamos sin prueba | Áreas que no se hablan, stock que no cierra, demoras sin culpable claro | Cadena con muchos terceros (transportistas, distribuidores, proveedores), auditorías, litigios |
| **Qué tiene hoy** | WhatsApp + Excel + talonario de remitos | Sistema de gestión local o ERP liviano, más planillas en los bordes | SAP / Oracle / Dynamics, con los terceros afuera del sistema |
| **Qué le frena para cambiar** | Precio, miedo a «sistemas complicados», no tiene informático | Implementaciones largas y consultoras caras | Integración, seguridad, cumplimiento y aprobación de compras |
| **Qué compra** | Algo que se usa el mismo día, desde el celular, barato | Control de entregas y stock, tablero para gerencia, permisos por área | Trazabilidad con terceros, evidencia para auditoría y para lo legal, API e integración con su ERP y BI |
| **Plan sugerido** | Emprendedor / Inicial | Profesional | Empresa |

## 3. Qué ofrecemos distinto de un ERP

| | ERP tradicional | Smart Orders |
|---|---|---|
| **Implementación** | Meses, con un partner implementador | El mismo día: registro → invitar personas → usar |
| **Quién lo usa** | Empleados capacitados | Cualquiera, incluso una persona de 60+ que no usa computadoras, desde el celular |
| **Terceros** (clientes, choferes, proveedores) | Quedan afuera o necesitan licencias caras | **Invitados gratis** dentro de la cuenta de la empresa |
| **Prueba ante un conflicto** | Logs internos que el dueño del sistema podría modificar | **Historial sellado en blockchain**: ni nosotros ni la empresa lo pueden alterar, y un tercero lo puede verificar |
| **Precio** | Licencias por usuario + implementación + mantenimiento | Desde USD 19/mes, sin implementación, con clientes ilimitados |
| **BI** | Potente pero cerrado o con conectores pagos | Tablero incluido + **conector para Power BI** y exportación abierta 🧭 |
| **Lo legal** | Hay que pedir informes a sistemas | **Rol de consultoría legal**: acceso de solo lectura al historial imborrable, con paquete de evidencia descargable |

Lo que **no** hacemos, y tenemos que decirlo con honestidad: contabilidad general, liquidación de sueldos, producción/MRP ni facturación electrónica fiscal. Para eso nos **integramos** (API, exportaciones) con el sistema que la empresa ya usa.

## 4. Módulos: de «pedidos» a «operaciones verificables»

Todo se construye sobre el mismo motor: **eventos firmados por la persona responsable, guardados con detalle en la base y sellados por huella en blockchain** (ADR-010). Cada módulo nuevo agrega tipos de evento y pantallas, no contratos nuevos.

| Módulo | Qué resuelve | Eventos que se sellan | Estado |
|---|---|---|---|
| **Pedidos** | Pedido → pagado → despachado → entregado → recibido | Cada paso | ✅ |
| **Entregas (prueba de entrega)** | «Yo lo entregué» / «A mí no me llegó» | Entrega con foto, ubicación, nombre de quien recibe y firma en pantalla; entrega parcial; rechazo con motivo | 🧭 |
| **Stock** | El stock que no cierra | Ingreso, egreso, ajuste (con motivo y aprobación), inventario físico, diferencias | 🧭 |
| **Depósito** | Qué entra, qué sale, dónde está | Recepción de mercadería (contra el pedido de compra), ubicación, armado del pedido (picking), control antes de despachar | 🧭 |
| **Logística** | Quién lleva qué y cuándo | Hoja de ruta, asignación de transportista, salida, cada parada, devolución | 🧭 |
| **Compras / proveedores** | El otro lado de la cadena | Orden de compra, confirmación del proveedor, recepción, conformidad | 🧭 |
| **Reclamos y disputas** | Cerrar discusiones con datos | Apertura del reclamo, evidencia adjunta, resolución | 🧭 |

**Mirada blockchain para stock y depósito.** Los movimientos de stock son muchos. **Nunca** se escribe uno por transacción: entran en el **sellado por lotes** (raíz de Merkle cada N minutos), así que su costo de red es prácticamente cero. Lo que se prueba es que *ese movimiento lo registró esa persona, en ese momento, y no se modificó después*. Así, un ajuste de stock «para que cierre» queda a la vista con su autor.

## 5. Roles: más roles, y la empresa crea los suyos

Los roles de fábrica son plantillas. Según ADR-010, cada empresa los edita, crea los suyos y archiva los que no usa, y la historia nunca se borra.

| Rol de fábrica | Qué hace | Tipo |
|---|---|---|
| Administración | Plan, pagos, personas, roles | Interno |
| Gerencia | Ve todo y el tablero (solo lectura) | Interno |
| Ventas / Vendedor 🧭 | Carga pedidos para sus clientes | Interno |
| Finanzas | Confirma pagos | Interno |
| Compras 🧭 | Emite órdenes de compra y da la conformidad a proveedores | Interno |
| Depósito 🧭 | Recepción, ubicación, armado, inventario | Interno |
| Logística | Despacho y entrega | Interno |
| Chofer / Transportista 🧭 | Solo sus entregas del día, desde el celular, con la prueba de entrega | Externo o interno |
| Cliente | Pide y confirma la recepción de sus pedidos | Externo (gratis) |
| Proveedor 🧭 | Confirma órdenes de compra y entregas | Externo (gratis) |
| **Consultoría legal** | **Ve el historial imborrable de toda la empresa y descarga evidencia; no puede modificar nada** | Externo o interno, con acceso con vencimiento |
| Contador / Auditor externo 🧭 | Igual que el anterior, orientado a auditoría contable | Externo, con vencimiento |

## 6. Consultoría legal: el historial imborrable para conflictos

**Qué ve:**

- Todos los pedidos de la empresa, con cada paso: quién lo hizo, con qué rol, cuándo, y su código de verificación.
- Puede descargar un **paquete de evidencia** por pedido, que incluye:
  - los datos del pedido;
  - cada paso con su autor y fecha;
  - las huellas encadenadas;
  - los códigos de verificación en la red;
  - las instrucciones para que un perito informático lo verifique sin pedirnos permiso.

**Qué no puede:** crear, confirmar ni cambiar nada. No ve el plan ni la facturación, y no administra personas.

**Controles:**

- El acceso lo da la administración desde «Equipo».
- 🧭 El acceso puede tener **fecha de vencimiento**, por ejemplo por la duración de un litigio.
- 🧭 Cada consulta y cada descarga del consultor quedan registradas: se sabe quién miró qué y cuándo.

**Valor probatorio (orientativo, a validar con un abogado):**

- En Argentina, la Ley 25.506 distingue *firma digital* (con certificado de un certificador licenciado) de *firma electrónica*. Los pasos firmados con passkey o biometría son **firma electrónica**: tienen valor probatorio, pero quien la invoca debe acreditar su validez.
- El sello en blockchain y las huellas encadenadas **refuerzan la integridad y la fecha cierta técnica** del registro, y facilitan la pericia informática.
- 🧭 Para clientes que lo necesiten, se puede integrar firma digital con certificado licenciado en pasos críticos.

## 7. Power BI y lo «legal-BI»

- **Hoy:** el tablero incluido y la exportación CSV (se abre en Excel o Power BI).
- 🧭 **Conector para Power BI:**
  - Un *feed* OData/REST de solo lectura por empresa, con token de API y permisos.
  - Tablas: pedidos, pasos (con tiempos), entregas, movimientos de stock, personas y roles.
  - Plantilla `.pbit` con los indicadores que ya calcula el tablero: cumplimiento, tiempos por etapa, demoras, top clientes.
- 🧭 **Indicadores de cumplimiento** (lo que SAP no muestra con prueba):
  - Porcentaje de pasos sellados.
  - Ajustes de stock por persona.
  - Entregas con y sin prueba completa.
  - Reclamos resueltos con evidencia.

## 8. Precio y posicionamiento

- **Mensaje:** «Control de pedidos, entregas y stock con prueba imborrable. Lo usa cualquiera. Desde USD 19 por mes.»
- **La palanca de precio** es el sellado por lotes (ADR-010 §4.2): el costo de red por pedido baja a casi cero, así que el precio se fija por **valor** y no por costo. Ver `pricing-and-roi.md` §7.
- **Clientes, proveedores y choferes gratis e ilimitados.** La empresa paga por sus personas internas y por volumen, no por cada tercero que suma. Así la plataforma crece sola: cada cliente invitado puede ser la próxima empresa que compra.
- **Canal sugerido:** estudios contables y consultores legales. Ya atienden a muchas pymes y son quienes sufren la falta de evidencia. Se les puede ofrecer el rol de consultoría gratis más una comisión por referido.

## 9. Riesgos

| Riesgo | Mitigación |
|---|---|
| «Blockchain» asusta o suena a cripto | En el producto no se menciona. Se habla de «sello que nadie puede cambiar», y lo técnico va a Documentación |
| Expectativa de «reemplaza a SAP» | Mensaje claro: operaciones y prueba sí; contabilidad y sueldos no (integración) |
| Valor legal sobrevendido | Textos revisados por un abogado; distinguir firma electrónica de firma digital |
| Volumen alto de eventos (stock) | Sellado por lotes; nunca una transacción por movimiento |
| Dependencia de una sola red | Core desacoplado detrás de un puerto (`BlockchainPort`); las huellas sirven en cualquier red |

## 10. Hoja de ruta sugerida

1. **Ya:** pedidos, roles fijos, consultoría legal (solo lectura con paquete de evidencia), planes y pagos.
2. **Próximo:**
   - persistencia (PostgreSQL + Redis);
   - roles editables y passkeys;
   - sellado por lotes con el programa Core;
   - verificador público.
3. **Luego:**
   - Entregas con prueba de entrega;
   - app de chofer (PWA);
   - feed para Power BI.
4. **Después:**
   - Stock y depósito;
   - Compras y proveedores;
   - acceso con vencimiento y registro de consultas para auditoría.
5. **Empresa:**
   - SSO;
   - API e integración con SAP y otros ERP;
   - firma digital con certificado;
   - una base de datos por tenant.
