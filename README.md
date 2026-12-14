Smart Orders Platform – Proof of Concept

This repository contains a Proof of Concept (PoC) for Smart Orders Platform:
a verifiable operations system based on signed workflows, role-based actions, and immutable state transitions on-chain.

The project demonstrates how operational processes (payments, shipping, delivery, confirmations) can be modeled as cryptographically verifiable facts, removing ambiguity, disputes, and trust assumptions between parties.

🧩 Project Components

Backend
NestJS API with Solana integration (authentication, verification, orchestration)

Frontend
React + TypeScript UI designed for non-technical users (large type, plain Spanish, one action per screen),
with a BI dashboard for managers and a pricing / ROI page. It talks only to the Gateway (HTTP, HATEOAS links);
a built-in demo mode runs everything in the browser. See ADR-008.

⚡ Probarlo ya (sin backend, sin Phantom)

cd frontend && npm install && npm run dev

Abrí http://localhost:5173: vas a ver la landing. Desde ahí podés:
- «Probar gratis»: crear una empresa con email y contraseña (14 días de prueba, con pedidos de ejemplo);
- «Ver la demo»: entrar como Cliente, Finanzas, Logística, Gerencia, Administración, Consultoría legal o Plataforma.
Todo corre en el navegador (modo de prueba). Más detalles en frontend/README.md.

Con el backend real y base de datos PostgreSQL:

```bash
docker compose up -d                       # PostgreSQL local en 127.0.0.1:5432
cd backend && DATABASE_URL=postgres://smart:smart@localhost:5432/smart_orders \
  DEMO_PASSWORD=... JWT_SECRET=... npm run start:dev   # puerto 4000, migra solo al arrancar
VITE_API_URL=http://localhost:4000 npm run dev         # en frontend/
```

Sin `DATABASE_URL` el backend guarda todo en memoria (sirve para probar, se pierde al reiniciar).
Tests contra PostgreSQL: `TEST_DATABASE_URL=postgres://smart:smart@localhost:5432/smart_orders npm test`.

🚀 Quick Start (Docker – Recommended)

The backend and frontend are deployed independently.
There is no docker-compose by design.

Requirements

Docker

Git

📁 Repository Structure
smart-orders/
├── backend/        # NestJS API (Render)
├── frontend/       # React UI (Vercel)
└── README.md

🔧 Backend – NestJS API
1️⃣ Environment configuration
cd backend
cp .env.example .env


Example .env:

PORT=3000
JWT_SECRET=supersecret
SOLANA_RPC_URL=https://api.devnet.solana.com

2️⃣ Build & run with Docker
docker build -t smart-orders-backend .
docker run -p 3000:3000 --env-file .env smart-orders-backend


Backend will be available at:

http://localhost:3000

🎨 Frontend – React UI
1️⃣ Environment configuration
cd frontend
cp .env.example .env


Example .env (leave VITE_API_URL empty for demo mode):

VITE_API_URL=http://localhost:3000
VITE_SALES_EMAIL=

2️⃣ Build & run with Docker
docker build -t smart-orders-frontend --build-arg VITE_API_URL=http://localhost:3000 .
docker run -p 5173:80 smart-orders-frontend


Frontend will be available at:

http://localhost:5173

🔗 Deployed Demo

Frontend (Vercel)
👉 smart-orders-proof-trust-ops-platfo.vercel.app
 

Backend (Render)
👉 https://smart-orders-backend.onrender.com

🔐 Authentication Flow – Phantom Login

Smart Orders does not rely on passwords or traditional sessions.

Login flow

User connects Phantom Wallet from the frontend

Backend issues a challenge message

User signs the message with Phantom

Backend verifies the signature

A JWT is issued and returned to the frontend

This guarantees:

Wallet ownership

Non-repudiation

No shared secrets

📡 API Endpoints (Backend)
Authentication & accounts (ADR-009)
GET  /auth/challenge?wallet=        POST /auth/login            (wallet, ed25519)
POST /auth/register                 POST /auth/login/password   (email + password, lockout)
POST /auth/password/forgot|reset    POST /auth/invite/accept
GET|PATCH /identity/me              POST /identity/me/password
GET|POST|PATCH|DELETE /org/members  (admin only, per company)

Orders
GET    /orders
POST   /orders
POST   /orders/:id/mark-paid
POST   /orders/:id/mark-shipping
POST   /orders/:id/mark-delivered
POST   /orders/:id/mark-received


All critical transitions are validated on-chain, not just in the API.

🔄 Order Workflow (On-chain)

Each order is an immutable state machine:

Created → Paid → Shipping → Delivered → Received

Role-based permissions

Customer

Create order

Confirm received

Finance

Mark order as paid

Logistics

Mark shipping

Mark delivered

Invalid transitions are rejected by the Solana program itself.

📌 What This PoC Demonstrates

Orders modeled as on-chain immutable workflows

Role-based transitions enforced on-chain

Cryptographic signatures per role

Multiple orders per user using PDAs

Full historical traceability

UI abstraction for non-technical users

⚠️ This is a Proof of Concept, not production-ready software.

🧠 Project Status
Area	Status
Core technical hypothesis	✅ Validated
On-chain workflow rules	✅ Validated
Phantom login flow	✅ Validated
UI usability	✅ Validated
Production hardening	❌ Pending
Enterprise features	❌ Out of scope
🧪 Proof of Concept Scope

This PoC intentionally focuses only on risk validation:

Can workflows be enforced on-chain? → ✅

Can multiple roles sign independently? → ✅

Can data be audited without trust? → ✅

The redesigned frontend adds a manager BI dashboard and a pricing/ROI page on top of this scope.

📚 Key documents

- docs/business/strategy-vs-erp.md — qué necesita cada empresa, qué ofrecemos distinto de SAP, módulos (entregas, stock, depósito, logística), roles, Power BI y lo legal
- docs/architecture/adr/ADR-010-Multi-tenant-Roles-Hybrid-Storage-and-Modular-OnChain.md — PROPUESTA: empresa como tenant, roles editables, passkeys, base centralizada + blockchain por lotes, Core + módulos
- docs/architecture/adr/ADR-009-Accounts-Access-Control-and-Billing.md — cuentas, permisos, equipo, planes y pagos, consultoría legal

- docs/architecture/adr/ADR-008-Frontend-Redesign-Accessible-UX-and-BI.md — UX, HATEOAS actions, BI
- docs/business/pricing-and-roi.md — plans, unit economics (incl. on-chain rent), ROI model and scenarios
- docs/contracts/orders.frontend.contract.json — API the frontend expects from the Gateway

🛣️ Next Steps (Post-PoC)

Harden backend security & rate limiting

Indexer or hybrid off-chain cache

Multi-organization support (done: company accounts, team, permissions, PostgreSQL persistence)

Batch anchoring of step fingerprints (ADR-010) — cuts network cost per order to ~0

SLA analytics dashboards (UI done in the frontend; move computation to the backend/indexer)

close_order instruction to reclaim per-order rent (required before charging; see pricing-and-roi.md)

Enterprise audit exports

Legal & compliance review

🧠 Final Note

Smart Orders Platform is not a blockchain app and not an ERP.

It is a trust infrastructure.

It does not replace existing systems —
it makes them auditable, verifiable, and dispute-proof.
