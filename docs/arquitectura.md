# Arquitectura de Cliply

> Documento vivo: se completa en cada fase. Estado actual: **fase 2 (ledger)**.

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

## Ledger de doble entrada (`src/lib/ledger`)

### Convención de signos

`amountCents > 0` significa que el dinero **entra** a la cuenta y `< 0` que **sale**. Una transferencia de A a
B se registra como `{ A: -x, B: +x }`. Las entradas de cada transacción suman 0, así que la suma de **todas**
las cuentas (balance de comprobación) es siempre 0. `EXTERNAL` representa el mundo exterior: su saldo
negativo es el dinero que hay dentro de Cliply.

### Cuentas

| Tipo                | Dueño                | Puede ser negativa |
| ------------------- | -------------------- | ------------------ |
| `EXTERNAL`          | sistema              | sí (por diseño)    |
| `PLATFORM_REVENUE`  | sistema              | no                 |
| `ADVERTISER_CASH`   | anunciante (userId)  | no                 |
| `CAMPAIGN_ESCROW`   | campaña (campaignId) | no                 |
| `CLIPPER_HOLDING`   | clipero (userId)     | no                 |
| `CLIPPER_AVAILABLE` | clipero (userId)     | no                 |
| `PAYOUTS_PENDING`   | clipero (userId)     | no                 |

Cada cuenta tiene una clave única legible (`CAMPAIGN_ESCROW:<campaignId>`) y se crea al primer uso.

### Flujo del dinero

```
              depósito                 fondeo
 EXTERNAL ─────────────▶ ADVERTISER_CASH ─────────▶ CAMPAIGN_ESCROW
    ▲                          ▲                       │      ▲
    │                          │ reembolso (cierre)    │      │ anulación (fraude)
    │                          └───────────────────────┤      │
    │                                        ganancia  ▼      │
    │                             ┌─── CLIPPER_HOLDING (75 %) ┤
    │                             │    PLATFORM_REVENUE (25 %)┘
    │                  liberación ▼
    │                       CLIPPER_AVAILABLE ◀──── rechazo ───┐
    │                             │ solicitud de retiro        │
    │      pagado                 ▼                            │
    └──────────────────── PAYOUTS_PENDING ─────────────────────┘
```

| Operación              | Asiento                                                        | Clave de idempotencia                 |
| ---------------------- | -------------------------------------------------------------- | ------------------------------------- |
| `recordDeposit`        | EXTERNAL → ADVERTISER_CASH y ADVERTISER_CASH → CAMPAIGN_ESCROW | `deposit:<id>`, `escrow-funding:<id>` |
| `recordEarning`        | CAMPAIGN_ESCROW → CLIPPER_HOLDING + PLATFORM_REVENUE           | `earning:<earningId>`                 |
| `releaseEarning`       | CLIPPER_HOLDING → CLIPPER_AVAILABLE                            | `release:<earningId>`                 |
| `voidEarning`          | CLIPPER_HOLDING + PLATFORM_REVENUE → CAMPAIGN_ESCROW           | `void:<earningId>`                    |
| `requestPayout`        | CLIPPER_AVAILABLE → PAYOUTS_PENDING                            | `payout-request:<payoutId>`           |
| `markPayoutPaid`       | PAYOUTS_PENDING → EXTERNAL                                     | `payout-paid:<payoutId>`              |
| `rejectPayout`         | PAYOUTS_PENDING → CLIPPER_AVAILABLE                            | `payout-rejected:<payoutId>`          |
| `refundCampaignEscrow` | CAMPAIGN_ESCROW (todo el saldo) → ADVERTISER_CASH              | `refund:<campaignId>`                 |

### Garantías

1. **Doble entrada:** `postTransaction` valida que las entradas sumen 0, que sean enteros distintos de cero y que
   toquen al menos 2 cuentas. Un _constraint trigger_ diferido de Postgres lo vuelve a comprobar al confirmar.
2. **Idempotencia:** `LedgerTransaction.idempotencyKey` es única. Repetir una operación devuelve la transacción
   original (`created: false`); reutilizar la clave con otro contenido lanza `IdempotencyConflictError`.
3. **Sin saldos negativos:** antes de registrar se bloquean las cuentas involucradas (`SELECT … FOR UPDATE`, en
   orden de id) y se rechaza el asiento si deja en negativo una cuenta protegida (`InsufficientFundsError`).
4. **Solo inserción:** triggers impiden `UPDATE` y `DELETE` en el ledger; las correcciones son asientos nuevos.
5. **Saldos calculados:** `getBalance`, `getOwnerBalances` y `getTrialBalance` suman `LedgerEntry`; no hay
   saldos guardados.
6. **Composición:** todas las funciones aceptan un cliente de transacción, para que el ledger y el cambio de
   estado de negocio (p. ej. `Deposit.status = CONFIRMED`) se confirmen juntos.

El balance de comprobación se ve en `/admin/ledger` y por consola con `pnpm ledger:check`.
