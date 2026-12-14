# ADR-010: Empresas como clientes, roles editables, almacenamiento híbrido y blockchain modular

## Estado

**Propuesto, todavía sin implementar.** Este documento describe el modelo para discutirlo antes de construirlo. Las cifras son estimaciones con los supuestos indicados y hay que validarlas en devnet antes de comprometerlas.

## Contexto

Pedidos de producto:

1. **Quien compra es una empresa.** Su administración crea los roles, da de alta a las personas y les asigna contraseña y clave biométrica. El resto de las personas solo usa la aplicación.
2. **El cliente de la empresa trabaja dentro de la cuenta de esa empresa.** No compra nada ni tiene una cuenta propia aparte.
3. **Cada empresa define sus roles:** puede agregar, editar y eliminar roles. Eliminar un rol nunca borra historia, porque lo registrado en blockchain queda.
4. **Gastar menos en fees.** Hay dos bases de datos:
   - una centralizada (todavía no decidida: Redis o Mongo) para los detalles;
   - una descentralizada, la blockchain, que es «la verdad». Ahí va solo lo más importante de cada transacción.
5. **Blockchain modular, tipo «maestro–esclavo»,** para no crear contratos nuevos a cada rato. Si hay que cambiar algo, se agrega una pieza más.
6. **Bajar el precio** y que igual tenga ROI para quien compra (ver `docs/business/pricing-and-roi.md`, §7).

Estado actual:

- **Pedidos:** el programa on-chain crea **una cuenta por pedido**, de 549 bytes, con título, detalle y monto en texto plano. El depósito (*rent*) es de 4.711.920 lamports, unos USD 0,71 con SOL a 150.
- **Roles:** son fijos (`customer`, `finance`, `logistics`, `manager`, `admin`) y están escritos en el código.
- **Datos:** el backend guarda todo en memoria (ADR-009).

---

## 1. Modelo de empresa (tenant)

```
Plataforma (Smart Orders)
└── Empresa / Organización  ← compra el plan, paga, es dueña de sus datos
    ├── Personas internas (miembros)   → cuentan como «personas» del plan
    │     ej.: Administración, Finanzas, Logística, Gerencia, o roles propios
    ├── Clientes de la empresa (externos, invitados)  → GRATIS e ilimitados
    │     hacen pedidos y confirman recepción, solo ven SUS pedidos
    ├── Roles (editables por la empresa)
    └── Flujos de pedido (plantillas versionadas)
```

Decisiones:

- **La empresa es el tenant.** Cada dato lleva un `orgId`, y cada consulta se filtra por `orgId` en el servidor. Se usa una sola base de datos con aislamiento lógico y, más adelante, opcionalmente, una base por tenant para el plan Empresa.
- **Hay dos tipos de persona dentro de una empresa:**
  - **Miembro interno:** usa licencia («persona» del plan).
  - **Cliente externo:** es un invitado. No paga licencia y ve solo los pedidos donde es parte.
  - Tener clientes **gratis e ilimitados** es una palanca comercial: la empresa quiere traer a todos sus clientes, y eso no le sube el precio.
- **Una persona puede estar en más de una empresa.** Por ejemplo, un cliente que le compra a dos distribuidoras. Se modela con `Membership(userId, orgId, roleIds[], kind: 'member' | 'customer')`, y la sesión indica en qué empresa se está trabajando.
- **Solo la administración da de alta personas.** Hay dos formas:
  - por invitación, con un enlace de un uso que vence en 7 días (ya implementado);
  - por **alta directa**: la administración crea el usuario con una contraseña temporal, y el sistema obliga a cambiarla en el primer ingreso.

## 2. Roles editables (RBAC por empresa)

**Los roles son conjuntos de permisos.** Los permisos son un catálogo fijo que el sistema entiende. Las empresas no inventan permisos: arman roles combinándolos.

| Permiso | Qué habilita |
|---|---|
| `order.create` | Crear pedidos |
| `order.view.own` / `order.view.all` | Ver los pedidos donde participa / todos los de la empresa |
| `order.step.<paso>` | Ejecutar un paso del flujo (ej. `order.step.paid`, `order.step.shipped`) |
| `analytics.view` | Ver el tablero |
| `members.manage` | Invitar, dar de alta, quitar acceso |
| `roles.manage` | Crear, editar y eliminar roles |
| `billing.manage` | Plan, pagos, facturas, baja |
| `workflow.manage` | Editar plantillas de flujo (futuro) |

- **Roles de fábrica:** al crear la empresa se copian Administración, Finanzas, Logística, Gerencia y Cliente. Son roles comunes: la empresa los puede renombrar o cambiar.
- **El rol Administración está protegido.** No se puede eliminar ni quitarle `members.manage`, `roles.manage` ni `billing.manage`. Siempre tiene que quedar al menos una persona activa con ese rol. Esta guarda ya existe hoy para el último administrador.
- **Eliminar un rol** es un **archivado**, no un borrado:
  - El rol deja de poder asignarse.
  - Las personas que lo tenían deben reasignarse antes; si no, la interfaz lo exige.
  - La historia sigue mostrando el nombre que tenía el rol cuando se usó.
- **Editar un rol crea una versión nueva** (`roleId`, `version`, permisos, `vigenteDesde`). Cuando alguien ejecuta un paso, queda registrado *con qué rol y versión* lo hizo. Así, aunque mañana el rol cambie, se puede demostrar que en ese momento tenía permiso.
- **Impacto en blockchain:** ninguno. On-chain no hay roles. Se registra la huella de cada paso (ver §4), que incluye `roleId@version`. Por eso eliminar un rol **no toca** lo ya sellado: la historia queda, como pide el requisito.
- **Pasos del flujo:** cada paso dice qué **permiso** lo habilita, no qué rol. Por ejemplo, «Pagado» requiere `order.step.paid`. Con eso, una empresa puede crear un rol «Caja» con ese permiso sin tocar código.
- **El servidor sigue siendo quien decide (ADR-001/006).** Los botones de la web aparecen solo si el servidor envía el enlace HATEOAS, que ahora se calcula con los permisos efectivos.

## 3. Autenticación: contraseña + clave biométrica

- **Contraseña:** se guarda con scrypt, como hoy, o con argon2id. Se mantiene el bloqueo por intentos, el mensaje genérico de error y el cierre de sesiones al cambiarla.
- **Clave biométrica = passkey (WebAuthn / FIDO2):**
  - La huella o el rostro **nunca salen del dispositivo**: el teléfono o la computadora firma con una clave privada que desbloquea la biometría.
  - El servidor guarda solo la **clave pública** de cada dispositivo (`Credential(userId, credentialId, publicKey, deviceName, createdAt, lastUsedAt)`).
  - Funciona con Android, iPhone, Windows Hello y Mac.
  - Para una persona mayor, «poné el dedo» es más fácil que una contraseña.
- **Políticas por empresa:**
  - La administración puede **exigir passkey** a ciertos roles, por ejemplo Finanzas.
  - La administración puede **exigir verificación biométrica para pasos sensibles**, como confirmar un pago. En ese momento el navegador pide la huella y firma *ese* paso.
- **No repudio sin criptomonedas:** la firma WebAuthn del paso se hace sobre el hash del paso.
  - Esa firma se guarda junto al detalle y entra en la huella que va a blockchain (§4).
  - Así queda probado que fue *esa persona, en ese dispositivo, con su biometría*.
  - Reemplaza a la billetera Phantom para el usuario común. La billetera queda como opción avanzada.
- **Recuperación:**
  - Si alguien pierde el teléfono, la administración puede revocar sus passkeys.
  - La persona vuelve a entrar con contraseña más un enlace de un solo uso.

## 4. Dos bases de datos: detalles afuera, verdad en blockchain

### 4.1 Qué va en cada lado

| Dato | Base centralizada | Blockchain |
|---|---|---|
| Pedido: título, detalle, monto, partes, adjuntos | ✅ completo | ❌ nunca en claro |
| Cada paso: quién, rol@versión, fecha, firma WebAuthn | ✅ completo | Solo **huella** (hash) |
| Huella del paso = `SHA-256(paso canónico + sal del pedido + huella anterior)` | ✅ | ✅ (dentro de un lote, §4.2) |
| Usuarios, roles, planes, facturas, sesiones | ✅ | ❌ |

- **La sal por pedido** (aleatoria, guardada fuera de la cadena) evita que alguien adivine un monto probando valores. Sin sal, un hash de «$ 150.000» se puede descubrir.
- **Huellas encadenadas:** cada paso incluye la huella del anterior. Por eso no se puede borrar ni reordenar un paso del medio sin que se note.
- **Cómo se verifica:**
  - La empresa (o su contador o abogado) exporta el pedido con sus pasos, firmas y sal.
  - Cualquiera recalcula las huellas y comprueba que están en la cadena.
  - Si alguien modificó la base centralizada, la huella no coincide y la adulteración queda en evidencia.

### 4.2 Sellado por lotes (la gran baja de costos)

En lugar de una transacción y una cuenta por pedido:

1. Cada paso confirmado entra en una cola (Redis/BullMQ) con su huella.
2. Cada **N minutos** (o cada M pasos), el servicio de sellado arma un **árbol de Merkle** con todas las huellas del período, de todas las empresas.
3. Publica **una sola transacción** con la raíz del árbol (32 bytes) en el programa Core (§5).
4. A cada paso le guarda su **prueba de Merkle** y el id de la transacción. Esa es la «constancia».

Costos (SOL a USD 150; comisión base de 5.000 lamports por firma):

| Esquema | Costo por pedido de 5 pasos | Notas |
|---|---|---|
| Actual: 1 cuenta de 549 B + 5 tx | ~USD 0,71 de depósito + USD 0,004 | El depósito queda inmovilizado si no se cierra la cuenta |
| Cuenta mínima de ~96 B (solo huellas) + `close_order` | ~USD 0,23 de depósito (recuperable) + ~USD 0,005 | Exige capital de trabajo para los pedidos abiertos |
| **Lotes cada 10 min** | **~USD 3,24 por mes para toda la plataforma** | 4.320 tx/mes, sin importar cuántos pedidos haya. Con 100.000 pedidos/mes, unos USD 0,00003 por pedido |

Contras del sellado por lotes, y cómo se mitigan:

- **El sello no es instantáneo** (demora hasta N minutos). En pantalla, el paso aparece como «confirmado», y luego como «sellado» cuando sale el lote. Para pedidos de alto valor se ofrece **«sello inmediato»** como opción paga (§7 del documento de precios): una transacción propia o una cuenta por pedido, como hoy.
- **La blockchain ya no impone la máquina de estados paso por paso**, porque solo ve raíces. La regla la impone el backend, y la cadena garantiza que **lo registrado no se puede alterar ni reordenar**. Para un cliente que exija que la cadena valide cada transición, existe el modo de sello inmediato con estado on-chain.
- **Opción a evaluar:** *compresión de estado* de Solana (árboles de Merkle concurrentes, como los NFT comprimidos), o ZK Compression (Light Protocol).
  - Permitiría una hoja on-chain por paso a costo de transacción, sin depósito por pedido.
  - Hay que medir en devnet el costo de crear el árbol y el de cada inserción antes de elegirla.

### 4.3 ¿Redis o Mongo?

No son alternativas: cumplen roles distintos.

- **Redis:** memoria rápida para sesiones, límites de intentos, colas (la cola de sellado) y caché del tablero. **No conviene como base principal**, porque los datos viven en memoria y la durabilidad es más débil.
- **Base principal (sistema de registro):** acá está la decisión real.
  - **PostgreSQL (recomendado):**
    - Los datos de este producto son muy relacionales: empresas → miembros → roles → permisos, y planes → facturas → pagos.
    - Las transacciones ACID evitan, por ejemplo, cobrar dos veces o dejar una empresa sin administrador.
    - `JSONB` cubre los campos flexibles del pedido.
    - Row-Level Security agrega una segunda barrera de aislamiento entre empresas.
  - **MongoDB (también viable):** cómodo para el «documento pedido» con sus pasos y adjuntos y para esquemas que cambian. Exige más cuidado con la integridad de facturación y permisos (transacciones multi-documento, validación de esquema).
- **Propuesta:** PostgreSQL más Redis. Si se elige Mongo, el diseño de este ADR no cambia: el backend ya está detrás de puertos (repositorios), y cambiar el adaptador no toca el dominio.

## 5. Blockchain modular («maestro–esclavo» = núcleo + módulos)

**Aclaración importante:** en Solana **no se crea un contrato por pedido ni por empresa**.

- Un *programa* es código sin estado. Se despliega una vez.
- Los datos viven en *cuentas* (PDAs) que ese programa administra.
- Hoy ya funciona así: un solo programa, y una cuenta por pedido.
- Lo que conviene evitar es desplegar programas nuevos para cada cambio, y eso se resuelve con el diseño de abajo.

La idea que te explicaron viene de Ethereum, donde se usan *proxies* o el «patrón diamante» (EIP-2535). En Solana, lo equivalente es un **núcleo con registro de módulos** (*hub & spoke*):

```
                ┌──────────────────────────────┐
                │  CORE (el «maestro»)          │
                │  · registro de empresas (hash)│
                │  · registro de módulos y      │
                │    versiones habilitadas      │
                │  · anclaje de raíces Merkle   │
                │  · autoridad (multifirma)     │
                └──────────────┬───────────────┘
           CPI / verificación  │  de registro
     ┌──────────────┬──────────┴───────┬────────────────┐
┌────▼─────┐  ┌─────▼──────┐   ┌───────▼──────┐  ┌──────▼──────┐
│ Workflow │  │ Sello      │   │ Escrow/pagos │  │ Disputas    │
│ v1 (hoy) │  │ inmediato  │   │ (futuro)     │  │ (futuro)    │
└──────────┘  └────────────┘   └──────────────┘  └─────────────┘
   «esclavos»: cada módulo hace una sola cosa
```

- **Core** es chico y casi no cambia. Guarda:
  - qué módulos (program IDs y versiones) están habilitados;
  - las raíces de los lotes.
- **Los módulos** se registran en Core con una transacción. Para agregar una funcionalidad se despliega **un** módulo nuevo y se lo registra. Los demás no se tocan.
- **Las versiones conviven.** Los pedidos creados con `workflow v1` siguen con v1. Los nuevos pueden usar v2. Nada se migra a la fuerza y la historia vieja sigue verificable.
- **Las actualizaciones son confiables:**
  - La autoridad de actualización de Core y de los módulos queda en una **multifirma** (por ejemplo Squads), con demora (timelock) y anuncio previo.
  - Un programa también se puede «congelar» (inmutable) cuando madura.
  - Esto importa porque si un solo desarrollador puede cambiar las reglas, la promesa de transparencia se debilita.
- **Recomendación pragmática:** con el sellado por lotes, la lógica on-chain es mínima. **Empezar con un solo programa Core** que haga el anclaje, y agregar módulos solo cuando algo *necesite* reglas en la cadena (sello inmediato con máquina de estados, o escrow de pagos). Así no se paga la complejidad de la modularidad antes de usarla.

## 6. Consecuencias

**Ventajas**

- Bajan los costos de red para la plataforma: de unos USD 0,71 a menos de USD 0,001 por pedido. Eso habilita planes más baratos (ver documento de precios, §7).
- Privacidad real: en la cadena solo hay huellas con sal, lo que cumple lo que promete la landing.
- Las empresas se configuran solas (roles, personas, flujos) sin pedir cambios de código.
- Biometría en lugar de billeteras: más simple para personas mayores y con mejor prueba de autoría.
- Se pueden sumar funciones on-chain nuevas sin redeployar todo.

**Desventajas y riesgos**

- El sello por lotes tiene demora y deja que el backend sea quien impone el flujo. Se mitiga con huellas encadenadas, firmas WebAuthn y la opción de sello inmediato.
- Hay más piezas para operar: cola, servicio de sellado y multifirma.
- La verificación pública requiere exportar el pedido con su sal; hay que ofrecer un verificador de un clic.

## 7. Plan de implementación sugerido (cuando se apruebe)

1. Elegir la base de datos (PostgreSQL recomendado) con Redis, y hacer que los repositorios del backend dejen de estar en memoria.
2. Pasar al modelo Membership + permisos + roles versionados, y agregar la pantalla «Roles» en Equipo.
3. Agregar passkeys (alta de dispositivo, ingreso, y firma de pasos sensibles).
4. Agregar huellas encadenadas en la base y el servicio de sellado por lotes. Desplegar el programa Core v1 (anclaje de raíces) en devnet.
5. Agregar el verificador público (`#/docs/verificar` → subir el archivo exportado → resultado).
6. Agregar el módulo «sello inmediato» (el programa actual adaptado a huellas, más `close_order`) como opción paga.
7. Medir los costos reales en devnet y ajustar los precios del §7 del documento de negocio.
