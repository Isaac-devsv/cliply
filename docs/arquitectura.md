# Arquitectura de Cliply

> Documento vivo: se completa en cada fase. Estado actual: **fase 3 (campañas)**.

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
 ┌────────────────────────────────────────────────────────────────────┐
 │ src/server/campaigns · deposits · storage  (reglas de negocio,     │
 │ bloqueos de fila, auditoría)                                       │
 └────────────────────────────────────────────────────────────────────┘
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

## Campañas y fondeo (fase 3)

### Estados

```
            guardar borrador            continuar al fondeo
  (nueva) ───────────────▶ DRAFT ◀──────────────────────▶ PENDING_FUNDING ──┐
                             │  editar (vuelve a borrador)        │         │ admin confirma
                             │                                    │         │ depósito y el escrow
                    eliminar / cancelar                       cancelar      │ cubre el presupuesto
                             ▼                                    ▼         ▼
                        (borrada) / CANCELLED               CANCELLED     ACTIVE ⇄ PAUSED
                                                                            │
                                                                            ▼ (fase 5)
                                                                        COMPLETED
```

- La lógica vive en `src/server/campaigns/service.ts`; cada operación bloquea la fila de la campaña
  (`SELECT … FOR UPDATE`) y verifica que el anunciante sea el dueño.
- Las transiciones válidas están en `src/lib/campaigns/status.ts` (`canTransition`, `isEditable`).
- El mismo esquema Zod (`src/lib/campaigns/schema.ts`) valida el asistente en el navegador y la server action.

### Flujo del fondeo manual

```
 Anunciante                         Cliply                                   Admin
 ──────────                         ──────                                   ─────
 Continuar al fondeo ─────────────▶ PaymentProvider(manual).createIntent
                                    → datos bancarios + concepto CLP-XXXXXXXX
 Transfiere en su banco
 Sube comprobante ────────────────▶ validateProof (magic bytes, ≤ 5 MB)
                                    saveProof → storage/proofs/<uuid>.<ext>
                                    createDeposit → Deposit PENDING
                                    (uno por campaña, monto = presupuesto − depositado)
                                                                    ◀──────── Ve comprobante (/api/archivos, solo admin/dueño)
                                                                    ◀──────── Confirma con referencia bancaria
                                    confirmDeposit (UNA transacción de BD):
                                      · bloquea el depósito
                                      · Deposit CONFIRMED + providerRef (única)
                                      · recordDeposit → EXTERNAL → ADVERTISER_CASH → CAMPAIGN_ESCROW
                                      · escrow ≥ presupuesto ⇒ Campaign ACTIVE
                                      · AuditLog
                                                                    ◀──────── o rechaza con motivo → FAILED
```

Confirmar es idempotente (repetir devuelve `created: false` sin mover dinero) y seguro ante clics
simultáneos (bloqueo de fila + clave de idempotencia del ledger). El adaptador `wompi` implementa la misma
interfaz y, cuando se conecte, su webhook llamará a `confirmDeposit`.

### Brief Builder (`src/lib/ai`)

```
 generateBriefAction ── Zod + rateLimit ──▶ generateBrief(req, model)
                                              │ model = getBriefModel() (null sin API key)
                                              ├─ Claude: messages.parse + esquema Zod ─▶ normalizeAiBrief
                                              └─ error / sin clave / salida inválida ──▶ buildTemplateBrief
```

El brief se guarda en `Campaign.aiBrief` después de que el anunciante lo edita. Los datos del anunciante van
dentro de etiquetas `<campana>` y el prompt indica tratarlos como información, no como instrucciones.

## Cliperos y TikTok (fase 4)

### Cliente de TikTok (`src/lib/tiktok`)

`getTikTokClient()` devuelve una implementación de `TikTokClient` según `TIKTOK_MODE`:

- **live** (`live.ts`): Login Kit for Web (`/v2/auth/authorize/`, `/v2/oauth/token/`, `/v2/oauth/revoke/`) y
  Display API (`/v2/user/info/`, `/v2/video/query/`). Respuestas validadas con Zod, timeout de 15 s y errores
  como `TikTokApiError(code, message, logId)`.
- **mock** (`mock.ts`): cuenta determinista por usuario y vistas que crecen con el tiempo
  (`techo × (1 − e^(−horas/48))`), nunca decrecientes. Sirve para la fase 5 (snapshots).

### Conexión de la cuenta

```
 Conectar ─▶ connectTikTokAction
              ├─ mock: connectMockAccount → SocialAccount (token "mock:…" cifrado)
              └─ live: cookie state (httpOnly, 10 min) ─▶ TikTok ─▶ /api/tiktok/callback
                         valida state + sesión ─▶ exchangeCode ─▶ getUser ─▶ saveLiveAccount
```

`getAccessToken` renueva el token cuando faltan menos de 5 minutos (TikTok rota el refresh token) y marca la
cuenta como EXPIRED si la renovación falla.

### Envío y revisión de clips (`src/server/submissions`)

```
 submitClipAction ─ Zod + rateLimit ─▶ createSubmission
   disclosure ✔ · enlace completo ✔ · campaña ACTIVE y vigente ✔ · cuenta activa ✔ · seguidores ✔
   video.query con el token del clipero (propiedad) ✔ · publicado después del inicio ✔ · no repetido ✔
        └─▶ Submission PENDING_AI ──after()──▶ moderateSubmission (IA + reglas)
                                                ├─ político ─▶ FLAGGED
                                                └─ resto ───▶ PENDING_REVIEW
 /admin/revision ─▶ approveSubmission (FLAGGED exige confirmación) │ rejectSubmission (motivo)
                    requeueForModeration + moderateSubmission ("Volver a analizar")
```

Todas las transiciones bloquean la fila (`FOR UPDATE`), validan el estado actual y escriben en `AuditLog`.
La moderación (`src/lib/ai/moderation.ts`) usa salida estructurada con Zod; la recomendación de la IA es solo
informativa y nunca aprueba por sí sola.

## Verificación de vistas y dinero (fase 5)

### Jobs (`src/server/jobs`)

| Job         | Frecuencia | Qué hace                                                                                |
| ----------- | ---------- | --------------------------------------------------------------------------------------- |
| `snapshots` | cada 6 h   | `captureSnapshots` (API de TikTok o mock, 20 videos por llamada) + `processAllEarnings` |
| `close`     | diario     | `closeExpiredCampaigns`: COMPLETED + reembolso del escrow                               |
| `release`   | diario     | `releaseDue`: HOLDING vencidas y sin flags abiertos → AVAILABLE                         |

Se disparan con `GET /api/cron/<job>` (Bearer `CRON_SECRET`) o con `pnpm jobs:run <job>`.

### Ganancia de un periodo

```
 ViewSnapshot (único por envío y hora)
   └─▶ processEarning  [bloquea Campaign → Submission]
         vistas nuevas = snapshot − ya contabilizadas
         bruto = ⌊total × CPM/1000⌋ − bruto contabilizado, ≤ tope restante, ≤ escrow
         clipero = bruto × 75 %, plataforma = resto
         scoreFraud(señales) ─ ≥ 70 ─▶ FraudFlag
         Earning HOLDING (releaseAt = ahora + HOLD_DAYS)
         ledger: CAMPAIGN_ESCROW → CLIPPER_HOLDING + PLATFORM_REVENUE
         escrow = 0 ─▶ campaña COMPLETED
```

### Flujo completo del dinero

```
 Anunciante ──depósito──▶ ADVERTISER_CASH ──fondeo──▶ CAMPAIGN_ESCROW
                                                         │ ganancia
                              ┌──────────────────────────┴───────────┐
                              ▼                                      ▼
                       CLIPPER_HOLDING ──(7 días, sin flags)──▶ CLIPPER_AVAILABLE      PLATFORM_REVENUE
                              │ anulación (fraude)                   │ retiro
                              └──▶ CAMPAIGN_ESCROW                   ▼
                                                              PAYOUTS_PENDING ──pagado──▶ EXTERNAL
                                                                     └──rechazado──▶ CLIPPER_AVAILABLE
 Cierre/cancelación: CAMPAIGN_ESCROW ──reembolso──▶ ADVERTISER_CASH
```

### Pantallas

- Clipero: `/clipero/billetera` (reteniendo, disponible, en proceso, datos de pago, retiro, historial) y vistas y
  ganancias en `/clipero/clips`.
- Anunciante: resultados en el detalle de la campaña (gasto, vistas pagadas, CPM efectivo, clips) y cancelación con
  reembolso.
- Admin: `/admin/fraude` (liberar o anular), `/admin/retiros` (en proceso, pagado con referencia, rechazar) y
  herramientas de desarrollo en `/admin`.
