# Smart Orders — Plan de cobros, economía unitaria y ROI

**Estado:** Propuesta v1 (diciembre 2026)
**Fuente de verdad en código:** `frontend/src/lib/pricing.ts` (la página «Planes y precios» y su calculadora usan exactamente estos números; los tests en `frontend/src/test/pricing.test.ts` los fijan).

> Todo número marcado como **supuesto** es una hipótesis a validar con clientes reales. Este documento no contiene datos de mercado medidos.

---

## 1. Qué vendemos (en una frase)

Una forma **simple** de seguir pedidos entre cliente, finanzas y logística donde **cada paso queda firmado y no se puede alterar**, más un **tablero** que le muestra a la gerencia qué se traba y quién lo tiene que mover.

El valor no es «blockchain»: es **menos tiempo persiguiendo pedidos, menos reclamos y menos plata perdida en discusiones**. Blockchain es el mecanismo que vuelve creíble la prueba.

### Cliente ideal (ICP)

| Segmento | Dolor principal | Plan natural |
|---|---|---|
| Comercio / pyme con proveedores (ferretería, panadería, distribuidora chica) | «¿Ya pagaste? ¿Ya salió?» por WhatsApp todo el día | Inicial |
| Empresa con áreas separadas de Finanzas y Logística | Pedidos trabados sin dueño, reclamos de clientes | Profesional |
| Operación multi-empresa / multi-sucursal / proveedores externos | Disputas entre organizaciones, auditoría | Empresa |

---

## 2. Planes

Precios en **USD + impuestos** (el mercado objetivo inicial es Argentina; cobrar en USD protege contra la inflación). Pago anual = **2 meses gratis** (se pagan 10 de 12).

| | **Inicial** | **Profesional** ⭐ | **Empresa** |
|---|---|---|---|
| Precio mensual | **USD 49** | **USD 149** | **desde USD 490** |
| Precio anual (equivalente mensual) | USD 490/año (≈ 41/mes) | USD 1.490/año (≈ 124/mes) | desde USD 4.900/año |
| Pedidos incluidos por mes | 150 | 1.000 | 5.000 (a medida) |
| Pedido extra | USD 0,35 | USD 0,20 | USD 0,10 |
| Personas | 5 | 25 | ilimitadas |
| Seguimiento con firma + comprobante verificable | ✓ | ✓ | ✓ |
| Tablero | del mes | completo (tiempos por paso, cuellos de botella, cumplimiento) | completo |
| Alertas de demora | — | ✓ | ✓ |
| Exportación para auditoría | — | ✓ | ✓ (firmada) |
| Multi-organización / sucursales | — | — | ✓ |
| API / integración ERP, SSO | — | — | ✓ |
| SLA y soporte | estándar | prioritario | SLA contractual |

**Reglas comerciales**

- **Prueba gratis de 14 días** sin tarjeta, en Profesional, con datos de ejemplo precargados (el modo demo ya existe).
- **Recomendación automática:** la calculadora sugiere el plan más barato para el volumen, incluyendo excedentes (`recommendPlan`). Los precios son monótonos: más volumen nunca cuesta menos (test).
- **Implementación Empresa:** pago único sugerido de USD 1.500 (configuración, integración, capacitación). *Supuesto.*
- **Revendedores / contadores / despachantes:** 20 % recurrente el primer año. *Supuesto.*

### Ingresos adicionales (add-ons)

| Add-on | Precio sugerido | Por qué lo pagan |
|---|---|---|
| Marca propia (white-label) | USD 99/mes | Distribuidoras que quieren ofrecerlo a sus clientes |
| Retención extendida de comprobantes (> 2 años) | USD 29/mes | Auditoría y compliance |
| Conector ERP adicional | USD 49/mes c/u | Tango, SAP Business One, Odoo, etc. |

---

## 3. Economía unitaria (costo por pedido)

### 3.1 Costo on-chain — ⚠️ condición para que los precios cierren

Calculado a partir del programa actual (`blockchain/.../src/lib.rs`):

- `Order::SIZE` = 541 bytes + 8 de discriminador = **549 bytes** por cuenta de pedido.
- Rent mínimo para exención: (549 + 128) × 6.960 lamports = **4.711.920 lamports ≈ 0,00471 SOL por pedido**.
- Comisiones: 5 transacciones por pedido × 5.000 lamports ≈ **0,000025 SOL** (sin priority fees).

| Precio SOL (supuesto) | Rent inmovilizado por pedido | Comisiones por pedido |
|---|---|---|
| USD 100 | USD 0,47 | USD 0,0025 |
| USD 150 | USD 0,71 | USD 0,0038 |
| USD 200 | USD 0,94 | USD 0,0050 |
| USD 250 | USD 1,18 | USD 0,0063 |

**Conclusión:** con el diseño actual, el rent de cada pedido (USD 0,47–1,18) **supera el precio del pedido extra** (USD 0,10–0,35). Además, hoy `create_order` usa `payer = customer`, o sea que el cliente final paga ese rent desde su billetera, lo que agrega una fricción enorme.

**Decisiones necesarias antes de cobrar** (backlog técnico):

1. **Agregar una instrucción `close_order`** que, cuando el pedido termina (`Received`) y pasa el período de retención, cierre la cuenta y **devuelva el rent** a la plataforma. Antes de cerrarla, el hash del pedido y sus firmas se guardan en el índice off-chain (indexer, ver «Next Steps» del README), que es lo que respalda el comprobante.
2. **Que la plataforma pague el rent** (`payer = fee_payer` de la plataforma) y lo recupere al cerrar. El cliente no debería necesitar SOL.
3. (Alternativa para volumen Empresa) **Guardar solo el hash** de cada transición o usar compresión de estado, bajando el costo inmovilizado casi a cero.

Con (1) + (2), el costo real por pedido es **≈ USD 0,004 en comisiones** más el costo financiero del rent inmovilizado durante la retención: despreciable frente al precio.

### 3.2 Infraestructura (supuestos)

| Concepto | Costo mensual estimado |
|---|---|
| Backend (Render) + frontend (Vercel) en planes pagos | USD 50–100 |
| RPC Solana dedicado | USD 50–250 |
| Indexer + base de datos | USD 25–100 |
| **Total fijo** | **USD 125–450** |

### 3.3 Margen bruto (con `close_order`)

| Plan | Ingreso | Costo variable (pedidos incluidos × USD 0,004) | Margen sobre variable |
|---|---|---|---|
| Inicial | USD 49 | USD 0,60 | ~99 % |
| Profesional | USD 149 | USD 4,00 | ~97 % |
| Empresa | USD 490 | USD 20,00 | ~96 % |

**Punto de equilibrio de la infraestructura fija:** entre 3 y 10 clientes en Inicial, o entre 1 y 3 en Profesional.

---

## 4. ROI para el cliente

### 4.1 Modelo (lo mismo que calcula la página)

Entradas que completa el cliente:

| Variable | Significado |
|---|---|
| `P` | pedidos por mes |
| `V` | valor promedio de un pedido (USD) |
| `Hs` | horas por semana del equipo preguntando «¿en qué anda el pedido?» |
| `C` | costo de una hora de trabajo (USD) |
| `r` | % de pedidos con reclamo o discusión |
| `Hr` | horas para resolver cada reclamo |
| `L` | % del valor del pedido que se pierde en un reclamo |

Efectos supuestos (**conservadores, a validar en pilotos**):

- El seguimiento manual baja un **60 %** (el estado es autoservicio para todos).
- Los reclamos bajan un **50 %** (los pasos firmados y fechados cierran el «yo te dije / vos me dijiste»).

Fórmulas mensuales:

```
Ahorro seguimiento  = Hs × 4,33 × C × 0,60
Ahorro tiempo recl. = (P × r) × Hr × C × 0,50
Ahorro pérdidas     = (P × r) × V × L × 0,50
Ahorro total        = suma de los tres
Neto                = Ahorro total − costo del plan sugerido
Retorno (×)         = Ahorro total / costo del plan
Repago (días)       = costo del plan / Ahorro total × 30
```

### 4.2 Escenarios

| Escenario | P | V | Hs | C | r | Hr | L | Plan | Costo | Ahorro | Neto | Retorno | Repago |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **A. Pyme (valores por defecto)** | 300 | 250 | 8 | 8 | 3 % | 3 | 15 % | Inicial | USD 101,5 | USD 443 | **USD 342** | 4,4× | 7 días |
| **B. Empresa mediana** | 800 | 400 | 20 | 10 | 4 % | 4 | 15 % | Profesional | USD 149 | USD 2.120 | **USD 1.971** | 14,2× | 2 días |
| **C. Distribuidora grande** | 3.000 | 600 | 60 | 12 | 3 % | 4 | 10 % | Empresa | USD 490 | USD 6.732 | **USD 6.242** | 13,7× | 2 días |
| **D. Comercio muy chico** | 60 | 150 | 2 | 6 | 2 % | 2 | 10 % | Inicial | USD 49 | USD 47 | **−USD 2** | 1,0× | 31 días |

Los escenarios A a C se calcularon con las fórmulas de arriba y son reproducibles en la calculadora. A está cubierto por un test.

**Lectura honesta:**

- Para un comercio muy chico (D) **no conviene** pagar: la calculadora lo muestra en rojo en lugar de esconderlo. Para ese segmento hace falta un plan gratuito limitado (por ejemplo 30 pedidos por mes, 2 personas) que funcione como embudo de entrada.
- El mayor ahorro viene de **las pérdidas por reclamos**. Es el número que más hay que validar en los pilotos (pedir al cliente su historial de reclamos de 3 meses).

### 4.3 Cómo validar el ROI con un piloto (30 días)

1. **Línea de base** (semana 0): contar las horas de seguimiento (planilla simple), los reclamos y su resultado.
2. **Piloto** con un flujo real (por ejemplo, un proveedor y un cliente).
3. **Medición** en la semana 4 con el mismo método. El tablero ya da el tiempo por paso, los demorados y el % a tiempo.
4. **Caso de éxito** con números reales para la página de precios.

---

## 5. Métricas del negocio a seguir

| Métrica | Meta inicial (supuesto) |
|---|---|
| Conversión de prueba a pago | ≥ 15 % |
| Churn mensual (logos) | ≤ 3 % |
| Net revenue retention | ≥ 105 % (excedentes + upgrades) |
| CAC payback | ≤ 6 meses |
| Activación (primer pedido completo en los 3 primeros días) | ≥ 60 % de las pruebas |

---

## 6. Qué falta para empezar a cobrar

| # | Ítem | Área |
|---|---|---|
| 1 | `close_order` + que la plataforma pague el rent (sección 3.1) | Blockchain |
| 2 | Endpoints de órdenes e identidad/roles en el backend (el frontend ya consume el contrato: ver `docs/contracts/orders.frontend.contract.json`) | Backend |
| 3 | JWT real (hoy `SimpleJwtService` es un stub) y verificación real de firma ed25519 | Backend |
| 4 | Medición de uso por organización (pedidos por mes) para facturar excedentes | Backend |
| 5 | Cobro recurrente en USD (por ejemplo Stripe o Mercado Pago suscripciones) | Producto |
| 6 | Términos, privacidad y revisión legal (ya figura en «Next Steps») | Legal |
| 7 | Plan gratuito limitado como embudo (ver escenario D) | Producto |

---

## 7. Propuesta: precios más baratos que igual dan ROI (pendiente de aprobación)

> **Reemplazada** por [`plans-low-cost.md`](plans-low-cost.md) (planes de USD 1 a USD 40, SOL a USD 57), aprobada y aplicada el 14/12/2026. Las §2 a §4 de este documento usan los precios anteriores y quedan como historial.

> Depende del **sellado por lotes** (ADR-010 §4.2). Hasta que esté implementado, los planes vigentes son los de la §2.

### 7.1 Por qué se puede bajar el precio

| Costo por pedido (5 pasos, SOL a USD 150) | Hoy | Con sellado por lotes |
|---|---|---|
| Red (comisiones) | USD 0,004 | ~USD 0,00003 (USD 3,24/mes fijos para toda la plataforma, un lote cada 10 min) |
| Depósito (*rent*) | USD 0,71 inmovilizado por pedido | USD 0 (no hay una cuenta por pedido) |

El costo variable desaparece. Lo que queda es infraestructura fija, soporte y la comisión del medio de pago (estimada entre 3 % y 7 % según el medio; hay que verificarla con el proveedor elegido). Por eso **el precio se fija por valor**, y se puede abrir un escalón barato para pymes chicas.

### 7.2 Planes propuestos

**Clientes, proveedores y choferes invitados: gratis e ilimitados en todos los planes.** La empresa paga por sus personas internas y por el volumen de pedidos.

| Plan | Precio/mes | Pedidos incluidos | Personas internas | Pedido extra |
|---|---|---|---|---|
| Emprendedor (nuevo) | USD 19 | 60 | 3 | USD 0,25 |
| Inicial | USD 39 (antes 49) | 200 | 6 | USD 0,20 |
| Profesional | USD 119 (antes 149) | 1.200 | 25 | USD 0,12 |
| Empresa | desde USD 390 | 6.000 | ilimitadas | USD 0,08 |

Opciones adicionales:

- **Sello inmediato** para pedidos de alto valor, con transacción propia y estado validado en la cadena: USD 0,05 por pedido.
- **Conector para Power BI** (plan Profesional): USD 15/mes, incluido en el plan Empresa.
- **Pago anual:** 2 meses gratis, como ahora.
- **Precio en pesos** por Mercado Pago, con actualización trimestral.

### 7.3 ROI con estos precios

Se usa el mismo modelo de la §4.1 y los mismos efectos: −60 % de seguimiento manual y −50 % de reclamos, con 3 % de pedidos con reclamo, 3 h por reclamo y 15 % de pérdida.

| Empresa tipo | Pedidos/mes | Ticket | Seguimiento | Costo hora | Ahorro estimado/mes | Plan más barato | Paga | ROI | Se paga en |
|---|---|---|---|---|---|---|---|---|---|
| Micro | 40 | USD 120 | 2 h/sem | USD 6 | USD 53 | Emprendedor | USD 19 | 1,8× | 11 días |
| Pequeña | 120 | USD 200 | 5 h/sem | USD 7 | USD 183 | Emprendedor + extras | USD 34 | 4,4× | 6 días |
| Mediana | 600 | USD 300 | 15 h/sem | USD 8 | USD 933 | Inicial + extras / Profesional | USD 119 | 6,8× | 4 días |
| Grande | 3.000 | USD 400 | 40 h/sem | USD 10 | USD 5.090 | Profesional + extras | USD 335 | 14,2× | 2 días |

Con el plan Inicial actual (USD 49), la empresa *micro* casi no tenía ROI: +8 %. Con Emprendedor (USD 19) pasa a 1,8×. Ese es el segmento que se gana bajando el precio.

### 7.4 Qué hay que validar antes de cambiar precios

1. Medir en devnet el costo real del lote y las comisiones de prioridad en horas pico.
2. Confirmar la comisión del medio de pago elegido.
3. Hacer un piloto con 5 a 10 pymes para medir las horas de seguimiento antes y después (§4.3).
4. Actualizar `frontend/src/lib/pricing.ts`. La página de precios y la calculadora toman los valores de ahí.
