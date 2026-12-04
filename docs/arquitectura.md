# Arquitectura de Cliply

> Documento vivo: se completa en cada fase. Estado actual: **fase 1 (base)**.

## Módulos

```
                     ┌──────────────────────────────────────────┐
                     │              Next.js 15 (App Router)     │
                     │                                          │
  Navegador ───────▶ │  app/(public)   landing, campañas, legal │
  (mobile-first)     │  app/(auth)     ingresar, continuar      │
                     │  app/onboarding                          │
                     │  app/anunciante │ app/clipero │ app/admin │
                     │        │ Server Components + Actions     │
                     └────────┼─────────────────────────────────┘
                              ▼
     ┌────────────────────────────────────────────────────────────┐
     │ src/server/actions/*   (Zod + assertRole en cada action)   │
     └────────────────────────────────────────────────────────────┘
                              ▼
 ┌────────────┬─────────────┬────────────┬────────────┬──────────────┐
 │ lib/auth   │ lib/ledger  │ lib/tiktok │ lib/ai     │ lib/payments │
 │ Auth.js v5 │ doble       │ mock│live  │ Claude     │ manual│wompi │
 │ guards     │ entrada (F2)│ (F4)       │ (F3–F6)    │ (F3)         │
 └─────┬──────┴──────┬──────┴─────┬──────┴─────┬──────┴──────┬───────┘
       ▼             ▼            ▼            ▼             ▼
   PostgreSQL (Prisma)      API TikTok    API Anthropic   Banco / Wompi
                            (oficial)

  lib/jobs (F5) ◀── /api/cron/[job] (CRON_SECRET) ◀── Vercel Cron / pnpm jobs:run
```

Utilidades transversales: `lib/env.ts` (variables validadas con Zod), `lib/crypto.ts` (AES-256-GCM),
`lib/money.ts` (centavos, formato USD), `lib/dates.ts` (zona America/El_Salvador), `lib/audit.ts`.

## Autenticación y roles

1. El usuario entra con magic link (Mailpit en local), Google o, en desarrollo, el login de desarrollo.
2. Auth.js redirige a `/continuar`, que decide el destino: `/onboarding` si no tiene roles; si no, el panel
   de su rol activo.
3. `middleware.ts` (Edge) solo exige sesión en `/anunciante`, `/clipero`, `/admin` y `/onboarding`.
4. Cada layout de panel llama a `requireRole(...)`, y cada server action a `assertRole(...)`; ambos leen los
   roles frescos de la base de datos.

## Flujo del dinero (se detalla en la fase 2)

```
EXTERNAL ──depósito──▶ ADVERTISER_CASH ──fondeo──▶ CAMPAIGN_ESCROW
CAMPAIGN_ESCROW ──ganancia──▶ CLIPPER_HOLDING (75 %) + PLATFORM_REVENUE (25 %)
CLIPPER_HOLDING ──liberación──▶ CLIPPER_AVAILABLE ──retiro──▶ PAYOUTS_PENDING ──pagado──▶ EXTERNAL
CAMPAIGN_ESCROW ──cierre──▶ ADVERTISER_CASH (reembolso del sobrante)
```

Cada flecha es una `LedgerTransaction` con entradas que suman cero. Los saldos siempre se calculan desde
`LedgerEntry`.
