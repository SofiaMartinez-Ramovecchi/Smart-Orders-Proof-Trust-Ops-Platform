# ADR-008: Frontend Redesign — Accessible UX, HATEOAS-driven Actions and BI Dashboard

## Status

Accepted

## Context

The previous frontend (`frontend/src/index.jsx`, Parcel) was a Phantom test page that:

- built Anchor instructions by hand and talked to Solana directly, against ADR-001 («the frontend never talks to Solana for critical logic»);
- decided which actions to show based on a role dropdown (business rules in the UI);
- had no navigation, analytics or accessibility considerations.

Product goals for this iteration:

1. **Anyone can use it**, including non-technical people aged 60+: large type, plain Spanish, one main action per screen, no blockchain jargon.
2. **Managers get business intelligence**: volume, time per step, bottlenecks, SLA, delayed orders, export.
3. **It can be tried locally right away**, without Phantom, without a running backend and without devnet SOL.
4. **It can be sold**: pricing page and ROI calculator, backed by a documented model (`docs/business/pricing-and-roi.md`).

## Decision

### Stack

Vite + React + TypeScript, Recharts for charts, lucide-react for icons, Vitest + Testing Library for tests. No router or state library: a ~20-line hash router and two React contexts (auth, orders) cover the needs.

### Architecture (follows ADR-001 §5 and the frontend test strategy)

```
src/
├── api/        Gateway interface · HttpGateway (real) · DemoGateway (in-browser)
├── wallet/     WalletAdapter interface · PhantomWallet · DemoWallet
├── domain/     view-model types + all user-facing copy (copy.ts)
├── hooks/      useAuth (challenge→sign→verify), useOrders (shared store), useRoute, usePrefs
├── components/ OrderCard, OrderSteps, OrderActions, ConfirmDialog, ChartCard, Header…
├── pages/      Login, Home, Orders, OrderDetail, NewOrder, Dashboard, Help, Pricing
└── lib/        stats.ts (BI, pure), pricing.ts (plans + ROI, pure), format.ts (es-AR)
```

- **The frontend only knows the Gateway.** `VITE_API_URL` empty → `DemoGateway`; set → `HttpGateway`.
- **Actions are HATEOAS links.** Every order carries `_links`; the UI renders one button per POST link (`OrderActions`). The frontend never checks status or role to decide what is allowed. The demo gateway computes links with the same checks as the Solana program (state + `has_one` signer).
- **Navigation is driven by identity links** (`create-order`, `analytics`), not by role checks.
- **The DemoGateway** is a test double of the Gateway contract (`docs/contracts/orders.frontend.contract.json`). It seeds roughly 170 deterministic sample orders and persists changes in `localStorage`. A banner always says the data is sample data.

### UX principles (elderly-friendly)

| Principle | Implementation |
|---|---|
| Big and readable | 18px base, a text-size control (A / A+ / A++) that is remembered, ≥ 48px targets (≥ 56–64px for primary actions) |
| Plain words | «Pedido hecho / Pagado / En camino / Entregado / Recibido», «Ya recibí el pago», «Te toca a vos» |
| What do I do now? | Home = «Tenés N cosas para hacer» with the action button right on each card; the nav badge counts pending items |
| Never scary | Every action asks for confirmation in plain words, shows the order and amount, and explains it cannot be undone |
| Status never by colour alone | Badges = icon + words; step tracker with check marks and dates |
| Phones | Bottom tab bar within thumb reach, no horizontal overflow even at A++ (checked automatically at 360px) |
| Help | Role-specific «Cómo se usa» + FAQ |
| Accessibility | Native `<dialog>`, focus rings, `aria-current`, `aria-live` toasts, skip link, `prefers-reduced-motion`, `forced-colors`, a table view for every chart |

### BI dashboard

- One filter row (7 / 30 / 90 days) scopes everything; CSV export (`;` separator + BOM for Excel es-AR).
- KPI tiles: orders, amount (with change vs previous period), average total time, % on time (≤ `SLA_DAYS` = 6), currently delayed (> `ATTENTION_DAYS` = 3 without progress).
- «Lo que conviene mirar»: plain-language findings (slowest step, regressions ≥ 25 %, who holds delayed orders, top-customer concentration).
- Charts: orders/amount per rolling 7-day window (daily for 7d; the last bar always ends today, so there are no half-empty calendar weeks), orders per step (ordinal blue ramp), time per step (the slowest step highlighted, the rest grey), top customers, % on time with an 80 % goal line.
- «Pedidos que necesitan atención»: delayed orders, the worst first, with who has to act.
- Colours come from the validated data-viz palette: the ordinal ramp passed the validator (`--ordinal`, light surface), there is a single categorical series, and status colours are reserved for status. No dual axes.

### Analytics placement

`lib/stats.ts` computes over the orders the Gateway returns. This is fine for the PoC and tested as pure functions, but it does not scale. The identity link `analytics` already points to `/analytics/orders`, so moving the computation behind the backend or an indexer later does not change the UI contract.

## Consequences

### Positive

- The product can be demoed end to end locally in under a minute (`npm run dev`).
- The frontend complies with ADR-001: no Solana calls, no business rules.
- The backend team has an explicit contract to implement (orders, identity, directory, challenge).
- Pricing and ROI are code (`pricing.ts`) with tests, so the page and the documentation cannot drift.

### Negative / follow-ups

- The backend lacks `/auth/challenge`, `/identity/*` and `/orders*`; the real mode only works once these exist.
- Light theme only (a dark theme would need its own validated chart steps).
- Analytics run client-side over the full order list (see above).
- `create_order` rent economics need `close_order` before charging (see `docs/business/pricing-and-roi.md` §3.1).
