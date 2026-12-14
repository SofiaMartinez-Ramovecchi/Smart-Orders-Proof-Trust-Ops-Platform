# Smart Orders — Frontend

Interfaz pensada para que **cualquier persona** (también alguien de 60 años o más que no usa sistemas) pueda seguir pedidos, y para que la **gerencia** vea los números.

## Probarlo en 1 minuto

```bash
cd frontend
npm install
npm run dev
```

Abrí **http://localhost:5173** y tocá una de las 4 personas: Cliente, Finanzas, Logística o Gerencia.
No hace falta backend, Phantom ni SOL: arranca en **modo de prueba** con unos 170 pedidos de ejemplo.
Los cambios se guardan en el navegador; «Volver a empezar» (en la franja amarilla) restaura los datos.

### Qué probar

| Persona | Recorrido |
|---|---|
| **Finanzas** | Inicio → «Tenés N cosas para hacer» → «Ya recibí el pago» → confirmar |
| **Logística** | «Ya lo despaché» → después «Ya lo entregué» |
| **Cliente** | «Hacer un pedido nuevo» → completar → revisar → enviar; confirmar una recepción |
| **Gerencia** | «Tablero»: KPIs, hallazgos, gráficos, demorados, descarga CSV |
| Todos | Letra A / A+ / A++, Ayuda, «Imprimir comprobante» en un pedido, vista en celular |
| Sin sesión | «Planes y precios» con calculadora de ahorro |

## Conectarlo al backend real

```bash
cp .env.example .env
# VITE_API_URL=http://localhost:3000   (gateway Caddy)
npm run dev
```

Con `VITE_API_URL` configurada se usa `HttpGateway` y el ingreso con **Phantom** (challenge → firma → verificación).
El contrato que el backend tiene que cumplir está en [`docs/contracts/orders.frontend.contract.json`](../docs/contracts/orders.frontend.contract.json).

## Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo en http://localhost:5173 |
| `npm test` | Tests (Vitest + Testing Library) |
| `npm run build` | Chequeo de tipos + build de producción en `dist/` |
| `npm run preview` | Sirve el build |

Docker: `docker build -t smart-orders-frontend . && docker run -p 5173:80 smart-orders-frontend`
(para el modo real: `--build-arg VITE_API_URL=https://...`).

## Diseño

- Arquitectura, principios de UX y BI: [ADR-008](../docs/architecture/adr/ADR-008-Frontend-Redesign-Accessible-UX-and-BI.md)
- Precios y ROI: [docs/business/pricing-and-roi.md](../docs/business/pricing-and-roi.md)
