# Cliply

Marketplace de clipping para El Salvador: los anunciantes pagan solo por vistas verificadas con la API
oficial de TikTok y los cliperos ganan por cada mil vistas.

> Estado: **fase 3 (campañas)**. El README completo (jobs, TikTok live, e2e) llega en la fase 7.

## Requisitos

- Node.js 20 o superior (probado con 24)
- pnpm 10
- Docker (para Postgres y Mailpit)

## Levantar en local

```bash
cp .env.example .env          # y completa AUTH_SECRET y ENCRYPTION_KEY (openssl rand -base64 32)
pnpm install
pnpm db:up                    # Postgres en :5432 y Mailpit en :8025
pnpm db:migrate               # aplica migraciones
pnpm dev                      # http://localhost:3000
```

### Flujo disponible hasta ahora

1. Entra como **Anunciante**, completa el onboarding y crea una campaña en `/anunciante/campanas/nueva`
   (asistente de 6 pasos con brief de IA).
2. En **Continuar al fondeo** verás los datos bancarios y el concepto `CLP-XXXXXXXX`; sube el comprobante.
3. Entra como **Admin** → `/admin/depositos`, revisa el comprobante y confirma con la referencia bancaria.
   El dinero entra al escrow (`/admin/ledger`) y la campaña queda **activa** (`/campanas`).
4. Entra como **Clipero** → `/clipero` y conecta TikTok (en modo mock se conecta una cuenta simulada).
5. En **Explorar** abre la campaña, usa **Usar un video de prueba**, confirma la etiqueta de contenido de
   marca y envía. La moderación corre en segundo plano (prueba una descripción con "vota por" para ver
   cómo se marca como política).
6. Como **Admin** → `/admin/revision`: revisa el análisis y aprueba o rechaza con motivo.
7. Corre los jobs: `pnpm jobs:run snapshots` (o el formulario de herramientas de desarrollo en `/admin`). Se crean
   ganancias en retención y baja el escrow. Para ver crecer las vistas del mock: `pnpm jobs:run snapshots --advance-hours=24`.
8. Fuerza la retención: `pnpm jobs:run release --force-release`. El clipero ve su saldo disponible en
   `/clipero/billetera`, agrega datos de pago y pide un retiro; el admin lo marca pagado en `/admin/retiros`.
9. El anunciante cancela la campaña (o espera a que venza y corre `pnpm jobs:run close`): el escrow sobrante vuelve
   a su saldo. `pnpm ledger:check` confirma que el ledger suma 0.

### IA y pagos

- **IA (Brief Builder):** define `ANTHROPIC_API_KEY`. El modelo se elige con `ANTHROPIC_MODEL`
  (por defecto `claude-opus-5-5`). Sin clave, la app usa una plantilla editable y el flujo sigue igual.
- **Transferencias:** `MANUAL_BANK_*` define los datos bancarios que ve el anunciante.
- **Comprobantes:** se guardan en `UPLOAD_DIR` (por defecto `storage/`, ignorada por git). No están en
  `public/`: solo los ve el anunciante dueño y los admins.
- **Wompi:** el adaptador es un stub (`src/lib/payments/wompi.ts`) con los pasos para conectarlo.

### TikTok

- `TIKTOK_MODE=mock` (por defecto) simula la cuenta, los videos y vistas crecientes; no hace llamadas externas.
- `TIKTOK_MODE=live` usa Login Kit + Display API. Crea una app en developers.tiktok.com, agrega el redirect
  `TIKTOK_REDIRECT_URI` (por defecto `http://localhost:3000/api/tiktok/callback`) y define
  `TIKTOK_CLIENT_KEY` / `TIKTOK_CLIENT_SECRET`. `TIKTOK_SCOPES` controla los permisos pedidos.
- Los tokens se guardan cifrados con `ENCRYPTION_KEY` (32 bytes en base64:
  `node -e "console.log(crypto.randomBytes(32).toString('base64'))"`).
- La moderación de clips usa la misma `ANTHROPIC_API_KEY`; sin ella se aplican solo reglas y un humano decide.

### Cómo entrar

- **Magic link:** escribe tu correo en `/ingresar` y abre el enlace desde Mailpit (http://localhost:8025).
- **Login de desarrollo:** con `ENABLE_DEV_LOGIN=true` aparecen botones para entrar como Admin, Anunciante
  o Clipero sin correo. Nunca funciona en producción.
- **Admin:** los correos listados en `ADMIN_EMAILS` reciben el rol ADMIN al registrarse
  (por defecto `admin@cliply.local`).
- **Google:** opcional; define `AUTH_GOOGLE_ID` y `AUTH_GOOGLE_SECRET`.

## Scripts

| Script                                                 | Qué hace                                  |
| ------------------------------------------------------ | ----------------------------------------- |
| `pnpm dev`                                             | Servidor de desarrollo                    |
| `pnpm build`                                           | Build de producción                       |
| `pnpm lint` / `pnpm typecheck`                         | ESLint / TypeScript                       |
| `pnpm test`                                            | Tests unitarios y de integración (Vitest) |
| `pnpm ledger:check`                                    | Verifica que el ledger cuadre (suma 0)    |
| `pnpm jobs:run [snapshots\|close\|release\|all]`       | Corre los jobs en local (ver abajo)       |
| `pnpm format`                                          | Prettier                                  |
| `pnpm db:up` / `db:migrate` / `db:reset` / `db:studio` | Base de datos                             |

## Jobs

En producción, Vercel Cron llama a `/api/cron/snapshots` (cada 6 h), `/api/cron/close` y `/api/cron/release`
(diarios), según `vercel.json`, con `Authorization: Bearer $CRON_SECRET`. Sin `CRON_SECRET` las rutas responden 503.
En local:

```bash
pnpm jobs:run                         # todos
pnpm jobs:run snapshots --advance-hours=24   # simula 24 h después (vistas del mock crecen)
pnpm jobs:run release --force-release        # ignora la retención (respeta alertas de fraude)
```

Todos los jobs son idempotentes. Variables: `HOLD_DAYS` (7), `MIN_PAYOUT_CENTS` (2000), `SNAPSHOT_INTERVAL_HOURS` (6).

## Tests

`pnpm test` corre los tests unitarios y los de integración. Los de integración usan una base aparte
(`TEST_DATABASE_URL`, por defecto `cliply_test` en el mismo Postgres de Docker). Antes de correr se aplican las
migraciones con `prisma migrate deploy`, y cada test vacía las tablas que usa. Necesitas `pnpm db:up` antes.

> En Windows usa `127.0.0.1` en lugar de `localhost` en las URLs de Postgres: `localhost` intenta IPv6
> primero y abrir conexiones se vuelve muy lento.

## Documentación

- [docs/arquitectura.md](docs/arquitectura.md): módulos y flujo del dinero
- [docs/decisiones.md](docs/decisiones.md): decisiones tomadas ante ambigüedades
