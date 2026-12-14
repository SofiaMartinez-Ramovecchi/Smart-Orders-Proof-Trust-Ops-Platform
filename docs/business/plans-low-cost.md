# Planes accesibles: de USD 1 a USD 40 por mes (propuesta)

> **Estado:** **aprobada el 14/12/2026 y aplicada en la app.** **Reemplaza** a la §7 de `pricing-and-roi.md`.
> El catálogo vive en `frontend/src/lib/pricing.ts`; las reglas que valida el servidor (personas, roles, qué se sella), en `backend/src/common/plans.ts`.
> El costo de cadena de la §3 supone el **sellado por lotes** (ADR-010 §4.2), que todavía no está construido.
> Fecha de los precios de mercado: 14/12/2026.

## 1. La idea en una frase

El costo de Solana deja de depender de cuántos pedidos hay: se paga por **lote**, no por pedido. Lo que realmente cuesta es el servidor, el soporte y la comisión del medio de cobro. Con eso se puede ofrecer **un plan de USD 1 y otro de USD 3** para emprendedores y comercios chicos, y una escalera que llegue a **USD 40** para la pyme más grande.

## 2. ¿Seguimos con Solana? Sí

| Opción | Costo por registro | A favor | En contra | Veredicto |
|---|---|---|---|---|
| **Solana** | 5.000 lamports por firma ≈ USD 0,0003 | Barata, rápida (segundos), programable, ya está el código | Precio de SOL volátil | **Se queda como cadena principal** |
| Redes de capa 2 de Ethereum (Base, Polygon) | Del orden de USD 0,001 a 0,01 | Ecosistema grande | Habría que reescribir los contratos, sin ventaja de costo | No conviene cambiar |
| Bitcoin con OpenTimestamps | Gratis (los servidores públicos agrupan sellos) | La cadena más difícil de alterar, buena para juicios | Tarda de 1 a 12 h, no es programable | **Opcional, como «segundo escribano»** |

**Propuesta:**

- Seguir con Solana.
- Opcionalmente, una vez por mes, anclar en Bitcoin con OpenTimestamps la raíz del mes de Solana. Cuesta cero y suma una segunda prueba independiente para el rol legal.
- No es necesario para lanzar.

## 3. Cuánto cuesta realmente la cadena

SOL ≈ **USD 57** (cotización del 13/12/2026). El cálculo anterior usaba USD 150.

| Concepto | Cálculo | USD/mes |
|---|---|---|
| Un lote compartido cada 10 minutos (todas las empresas juntas) | 4.320 transacciones × 5.000 lamports = 0,0216 SOL | **≈ 1,23 para toda la plataforma** |
| Mismo lote con SOL a USD 300 (si se quintuplica) | 0,0216 × 300 | ≈ 6,50 |
| Comisión de prioridad en horas pico (margen ×5) | | ≈ 6 a 30, también para toda la plataforma |
| Sello propio de una empresa cada 10 min (solo plan de USD 40) | 4.320 tx por empresa | ≈ 1,23 por empresa |
| Depósito (*rent*) por pedido | **USD 0**: el lote se registra sin crear cuentas nuevas | 0 |

El costo que hay hoy en el código es de unos USD 0,27 inmovilizados por pedido (4.711.920 lamports con SOL a USD 57). Al dejar de crear una cuenta por pedido, ese costo desaparece.

**Conclusión:**

- La cadena cuesta menos de USD 0,01 por empresa por mes en los planes chicos.
- No es lo que limita el precio.

## 4. «Lo mínimo en blockchain»: los dos roles que importan

En los planes de USD 1 y USD 3 se sellan solo **los dos momentos que valen en una discusión**:

1. **Cobro confirmado.** Lo firma quien vende.
2. **Recibido conforme.** Lo firma quien compra.

Los pasos intermedios («preparando», «en camino») se guardan en la base de datos, encadenados con huellas, pero no se sellan en la cadena.

Siendo honestos con los números: con lotes, sellar 2 pasos o 5 cuesta casi lo mismo. Limitar a dos roles **no es por costo**. Las razones son otras:

- **Simplicidad:** quien recién empieza tiene solo dos personas en la historia, vendedor y cliente.
- **Escalera:** los planes de USD 9 en adelante suman roles (finanzas, logística, gerencia, legal) y sellan cada paso. Esa es la razón para subir de plan.

## 5. Los planes

Los precios son en USD, sin IVA. En Argentina se cobran en pesos por Mercado Pago, con actualización trimestral. Clientes, proveedores y choferes invitados son **gratis e ilimitados** en todos los planes.

| Plan | Precio | Personas internas | Pedidos/mes | Qué se sella | Cada cuánto | Incluye |
|---|---|---|---|---|---|---|
| **Uno** | **USD 1** | 1 (la dueña o el dueño hace todo) | 15 | Cobro y recepción | Lote diario | Pedidos, enlace para el cliente, comprobante verificable |
| **Mini** | **USD 3** | 2 | 50 | Cobro y recepción | Lote cada hora | Lo anterior y un ayudante |
| **Emprendedor** | USD 9 | 4 | 150 | Todos los pasos | Cada 10 min | Roles de Finanzas y Logística, tablero simple |
| **Pyme** | USD 19 | 10 | 500 | Todos los pasos | Cada 10 min | Gerencia y tablero completo, Consultoría legal con historial, planillas |
| **Profesional** | **USD 40** | 25 | 1.500 | Todos los pasos | Cada 10 min con sello propio | Entregas con prueba (foto y firma), stock y depósito, Power BI, API, evidencia legal descargable, soporte prioritario |
| Empresa | A medida | Ilimitadas | Más de 1.500 | Todo | A medida | Contrato, SLA, inicio de sesión corporativo |

**Pedido extra:**

| Plan | Pedido extra | Tope |
|---|---|---|
| Uno | USD 0,05 | — |
| Mini | USD 0,04 | — |
| Emprendedor | USD 0,03 | — |
| Pyme | USD 0,02 | — |
| Profesional | USD 0,015 | — |
| Uno y Mini | — | Al llegar al doble de lo incluido, se sugiere pasar de plan. No se cobra sin aviso. |

### Por qué el plan de USD 1 no da pérdida

El problema de un plan de USD 1 no es la cadena: es la **comisión fija** del medio de cobro.

| Medio de cobro | Comisión sobre USD 1 | Comentario |
|---|---|---|
| Stripe (tarjeta internacional): 2,9 % + USD 0,30 | USD 0,33 (33 %) | Inviable mes a mes |
| Stripe, pago anual de USD 10 (2 meses gratis) | USD 0,59 por año ≈ USD 0,05/mes | Viable |
| Mercado Pago en pesos, acreditación inmediata | ≈ 7 % + IVA ≈ USD 0,085 | Viable. El porcentaje exacto para suscripciones no está publicado: confirmarlo en el panel de vendedor. |

**Reglas del plan Uno:**

- Se cobra **anual (USD 10, con los 2 meses gratis del pago anual)** con tarjeta internacional, o **mensual en pesos** por Mercado Pago (todavía no está en la demo).
- Soporte solo por ayuda en la app y por email, sin atención humana en el momento. El soporte es lo que más cuesta.

### Margen por plan (estimado)

| Plan | Precio | Comisión de cobro (8,5 %) | Servidor y base por empresa | Cadena | Margen bruto |
|---|---|---|---|---|---|
| Uno | 1,00 | 0,09 | 0,05 | ≈ 0 | **0,86 (86 %)** |
| Mini | 3,00 | 0,26 | 0,08 | ≈ 0 | **2,66 (89 %)** |
| Emprendedor | 9,00 | 0,77 | 0,20 | ≈ 0 | **8,03 (89 %)** |
| Pyme | 19,00 | 1,62 | 0,50 | ≈ 0 | **16,88 (89 %)** |
| Profesional | 40,00 | 3,40 | 1,50 | 1,23 | **33,87 (85 %)** |

*Servidor y base:* supuesto de un servidor compartido de unos USD 50/mes repartido entre cientos de empresas. Hay que medirlo con uso real.

**Costos fijos de la plataforma** (estimados): unos USD 300/mes, entre servidor, base, email, dominio y contador.

**Una mezcla posible al arrancar:**

| Plan | Empresas | Ingreso (USD/mes) |
|---|---|---|
| Uno | 200 | 200 |
| Mini | 100 | 300 |
| Emprendedor | 40 | 360 |
| Pyme | 20 | 380 |
| Profesional | 10 | 400 |
| **Total** | **370** | **≈ 1.640** (≈ 5 veces los costos fijos) |

## 6. ROI para cada cliente

Se usa el mismo modelo de `pricing-and-roi.md` §4.1, con estos supuestos para todos los escenarios:

- 60 % menos seguimiento manual;
- 50 % menos reclamos;
- 3 % de pedidos con reclamo;
- 15 % del valor perdido en cada reclamo.

| Cliente tipo | Plan | Pedidos/mes | Ticket (USD) | Seguimiento | Costo hora (USD) | Horas por reclamo | Ahorro/mes (USD) | ROI | Se paga en |
|---|---|---|---|---|---|---|---|---|---|
| Emprendedora (vende por Instagram) | Uno, USD 1 | 15 | 40 | 0,5 h/sem | 4 | 1 | 7,45 | 7,4× | 4 días |
| Comercio de barrio | Mini, USD 3 | 50 | 60 | 2 h/sem | 5 | 1,5 | 38,35 | 12,8× | 2 días |
| Taller o distribuidora chica | Emprendedor, USD 9 | 150 | 120 | 4 h/sem | 6 | 2 | 129,85 | 14,4× | 2 días |
| Pyme | Pyme, USD 19 | 500 | 200 | 8 h/sem | 7 | 3 | 527,99 | 27,8× | 1 día |
| Pyme grande | Profesional, USD 40 | 1.500 | 300 | 20 h/sem | 8 | 3 | 1.968,18 | 49× | menos de 1 día |

**Lectura honesta:**

- Con precios tan bajos, el ROI deja de ser la barrera. **La barrera pasa a ser la confianza y el hábito**: que la persona cargue sus pedidos en la app.
- Los efectos (−60 % y −50 %) **son supuestos**. Hay que medirlos en pilotos antes de publicar estos números como promesa.
- Una empresa con 3.000 pedidos pagaría USD 40 + 1.500 × USD 0,015 = **USD 62,50**. Eso deja dinero sobre la mesa. Por eso, por encima de 1.500 pedidos o 25 personas, se ofrece el plan **Empresa a medida**, que además necesita SLA y contrato.

## 7. Riesgos y cómo cubrirlos

| Riesgo | Cobertura |
|---|---|
| Muchos usuarios de USD 1 que piden soporte | Ayuda en la app, respuestas por email, sin teléfono |
| Que una empresa grande use el plan de USD 40 | Topes de personas y pedidos; los pedidos extra se cobran |
| Que SOL suba mucho | Aun a USD 300, la cadena cuesta unos USD 6,50/mes para toda la plataforma |
| Congestión de la red | Los lotes reintentan; el sello puede demorarse minutos sin afectar al usuario |
| Inflación en pesos | Precio en USD, cobro en pesos, actualización trimestral avisada con 30 días |
| Abuso con cuentas gratis | No hay plan gratis: la prueba de 14 días pide email verificado |

## 8. Qué hay que hacer para lanzarlo

**Ya hecho (14/12/2026):** planes en la página de precios, landing, registro y checkout; el plan Uno solo se paga anual; Uno y Mini sellan solo cobro y recepción; el equipo muestra qué roles trae cada plan y el servidor rechaza los que no están incluidos o superan las personas del plan. Uno y Mini no se recomiendan por encima del doble de sus pedidos incluidos (30 y 100).


1. **Sellado por lotes en devnet** (ADR-010 §4.2): una raíz de Merkle por lote, sin cuentas nuevas. Medir costo y demora reales.
2. **Diferenciar los planes en la app:** qué pasos se sellan, cuántas personas, roles disponibles.
3. **Mercado Pago, suscripciones en pesos:** confirmar la comisión real en el panel. Para el plan Uno, cobro anual con tarjeta internacional.
4. **Actualizar `frontend/src/lib/pricing.ts`:** la página de precios, la calculadora y «Mi plan» toman los valores de ahí.
5. **Piloto con 10 comercios chicos** para medir el seguimiento manual antes y después.

## Fuentes

- Estructura de comisiones de Solana: https://solana.com/docs/core/fees/fee-structure
- Cotización de SOL: https://www.coinglass.com/currencies/SOL, https://coinmarketcap.com/currencies/solana/historical-data/
- Suscripciones de Mercado Pago Argentina: https://www.mercadopago.com.ar/herramientas-para-vender/suscripciones
