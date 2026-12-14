# ADR-009: Accounts, Access Control, Billing and Legal Review

## Status

Accepted. Implemented in the frontend (demo gateway and HTTP gateway) and in the backend (accounts, auth, team, orders). Billing and platform endpoints exist only in the demo gateway so far.

## Context

People use the product with an email and a password, not with a wallet. Only authorized people may enter. A company admin manages the team and the plan. The platform owner needs to see revenue, network costs and usage. A legal consultant needs read-only access to the tamper-proof history.

## Decision

### Identity and sessions

- **Email + password.**
  - The backend stores passwords with scrypt; the demo uses salted SHA-256.
  - Minimum 10 characters, with letters and numbers.
  - Login errors are generic, so they do not reveal which emails have an account.
  - After 5 failed attempts the account locks for 15 minutes.
- **Wallet login (Phantom) stays available** as an advanced option, using a challenge plus ed25519 verification.
- **Sessions are HS256 JWTs that expire after 8 hours.** A global guard reloads the user on every request. Changing the password, changing permissions or removing access invalidates sessions immediately (session version).
- **Invitations** are single-use links that expire after 7 days. Only their hash is stored.

### Authorization

- Roles: `customer`, `finance`, `logistics`, `manager`, `admin`, `legal`, and `owner` (platform only).
- **Navigation and actions follow HATEOAS links:**
  - identity links: `orders`, `create-order`, `analytics`, `audit`, `billing`, `team`, `platform`;
  - order action links per party.
- The frontend never decides permissions. Route guards render a “no access” page when the link is missing.
- Each company is a tenant. Customers see only their own orders. Managers and legal reviewers see all orders of their company. Nobody sees another company's data.
- **Guard rails:** a company always keeps at least one admin, and you cannot remove yourself.
- **`legal` (Consultoría legal)** is read-only:
  - It sees every order and the **Historial** (all steps, with who did them, when, and the verification code).
  - It can download a per-order **evidence package**: JSON with the steps, verification codes, instructions, and the SHA-256 of the package.
  - It is never offered an action.

### Billing (hosted checkout)

- **Plans** come from `frontend/src/lib/pricing.ts`. New companies start on a 14-day trial, with no card.
- **Checkout** returns a `redirectUrl` to the payment provider's hosted page, so card data never touches the app.
  - In demo mode, a clearly labelled “pasarela de prueba” simulates an approved or rejected payment.
  - The demo payment step stands in for the provider's webhook.
- **Mi plan** shows:
  - status and usage, with the projection to the end of the period;
  - network cost (“lo pagamos nosotros”);
  - an estimated ROI from the company's real volume, with editable assumptions;
  - invoices, and the cancel button (Argentine “botón de baja”).
- **Plataforma** (owner only) shows:
  - MRR and ARR, revenue against costs, and margin;
  - network fees at an editable SOL price, and rent locked in open orders;
  - usage per company, with upsell and past-due alerts.

### Public site

- Landing page (explains transparency without jargon), pricing and ROI, a demo picker, and sign-up/sign-in/reset/invite pages.
- **Documentación** holds everything technical; **Legal** holds draft templates that a lawyer must review.

## Consequences

- The backend still keeps everything in memory. Persistence is the next step (ADR-010 proposes PostgreSQL + Redis).
- The billing, platform and audit endpoints still have to be implemented in the backend. The paths are already defined in `HttpGateway`.
- The evidence package format (`smart-orders/evidencia@1`) is versioned so future formats can add chained fingerprints and Merkle proofs (ADR-010).
