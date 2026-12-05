# Puesta en marcha (operar con cliperos y anunciantes reales)

Guía paso a paso para pasar de local (modo mock) a un sitio público con TikTok real.
Las cuentas y credenciales las creas tú; Cliply solo necesita las variables de entorno.

## 1. Base de datos (Postgres administrado)

1. Crea un Postgres 16 en Neon, Supabase o Railway (región cercana a EE. UU. este).
2. Copia la cadena de conexión **con TLS** (`?sslmode=require`) → `DATABASE_URL`.
3. Las migraciones se aplican solas en el build (`pnpm build:prod` = `prisma migrate deploy && next build`).

## 2. Hosting (Vercel recomendado)

1. Sube el repositorio a GitHub (privado) e impórtalo en Vercel.
2. Build command: `pnpm build:prod`. Node 20+.
3. Variables de entorno (Production):

| Variable                      | Valor                                                                                   |
| ----------------------------- | --------------------------------------------------------------------------------------- |
| `DATABASE_URL`                | la del paso 1                                                                           |
| `APP_URL`                     | `https://tu-dominio.com`                                                                |
| `AUTH_SECRET`                 | `openssl rand -base64 32`                                                               |
| `AUTH_TRUST_HOST`             | `true`                                                                                  |
| `ENCRYPTION_KEY`              | `openssl rand -base64 32` (**respáldala**: sin ella no se leen tokens ni datos de pago) |
| `CRON_SECRET`                 | otro secreto largo                                                                      |
| `ADMIN_EMAILS`                | tu correo (con 2FA)                                                                     |
| `BETA_MODE`                   | `true` mientras sea beta privada (solo entran los admitidos)                            |
| `SUPPORT_EMAIL`               | el correo de soporte que ven los usuarios                                               |
| `ENABLE_DEV_LOGIN`            | `false`                                                                                 |
| `STORAGE_DRIVER`              | `db` (Vercel no tiene disco persistente)                                                |
| `EMAIL_SERVER` / `EMAIL_FROM` | SMTP de tu proveedor (Resend, Postmark, SES…)                                           |
| `TIKTOK_MODE`                 | `mock` al inicio; `live` cuando completes el paso 4                                     |
| `ANTHROPIC_API_KEY`           | opcional: activa brief, moderación y resumen con IA                                     |
| `MANUAL_BANK_*`               | la cuenta donde los anunciantes transfieren                                             |

4. Conecta tu dominio y verifica que responda con HTTPS.

## 3. Correo (enlaces mágicos)

Cliply no usa contraseñas: el acceso es por enlace al correo (y Google si lo configuras).
Con Resend: verifica tu dominio (registros DNS), crea una API key y usa
`EMAIL_SERVER="smtp://resend:API_KEY@smtp.resend.com:587"` y
`EMAIL_FROM="Cliply <hola@tu-dominio.com>"`.

## 4. TikTok real (Login Kit + Display API)

> TikTok exige que el redirect URI sea **https**, absoluto, estático (sin parámetros ni `#`)
> y registrado en la app. Por eso la prueba con tu cuenta personal se hace con el sitio
> ya publicado (o con un túnel https, ver abajo), no con `http://localhost`.

1. Entra a [developers.tiktok.com](https://developers.tiktok.com/), crea una organización y una app web.
2. Agrega los productos **Login Kit** y **Display API**. Scopes: `user.info.basic`, `video.list`
   (y `user.info.profile`, `user.info.stats` si TikTok los habilita para tu app; si no, quítalos
   de `TIKTOK_SCOPES`).
3. En Login Kit registra el redirect URI: `https://tu-dominio.com/api/tiktok/callback`.
4. Completa los datos de la app con tus URLs públicas:
   términos `https://tu-dominio.com/legal/terminos`, privacidad `https://tu-dominio.com/legal/privacidad`.
5. **Sandbox para probar antes de la revisión**: crea un sandbox y agrega tu cuenta personal
   como _target user_ (hasta 10 cuentas; puede tardar hasta 1 hora en aparecer).
6. Copia `Client key` y `Client secret` → `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`;
   `TIKTOK_REDIRECT_URI` = el URI del paso 3; `TIKTOK_MODE=live`. Redespliega.
7. Prueba: entra como clipero → **Conectar TikTok** → autoriza → publica un clip en tu cuenta →
   envíalo a una campaña con el enlace completo del video.
8. Para abrir a todos los cliperos, envía la app a revisión de TikTok (explica que solo lees
   perfil y videos públicos para verificar vistas; nunca publicas).

**Túnel opcional (probar desde tu PC):** `cloudflared tunnel --url http://localhost:3000`
te da un `https://….trycloudflare.com`; regístralo como redirect URI y úsalo en `APP_URL` y
`TIKTOK_REDIRECT_URI`. La URL cambia cada vez que reinicias el túnel.

## 5. Jobs programados

- **Vercel Pro**: `vercel.json` ya define los crons (snapshots cada 6 h; cierre y liberación diarios).
- **Vercel Hobby** (crons solo diarios): usa el workflow `.github/workflows/cron.yml`. En GitHub →
  Settings → Secrets → Actions crea `CLIPLY_URL` y `CRON_SECRET`.
- Manual: `curl -H "Authorization: Bearer $CRON_SECRET" https://tu-dominio.com/api/cron/all`.

## 6. Primer día de operación

1. Entra con tu correo de `ADMIN_EMAILS` → tendrás el rol Admin.
2. Revisa **Admin → Solicitudes**: contacta a cada persona y admítela (Gobierno y partidos: verifica identidad y autorización antes).
3. Pide a 1–2 anunciantes admitidos que completen su **Información fiscal**, creen su campaña y suban el comprobante de transferencia.
4. Verifica cada transferencia en el banco y confírmala en **Admin → Depósitos** (activa la campaña).
5. Los cliperos admitidos conectan TikTok y envían clips.
6. Revisa clips en **Admin → Revisión** (nunca se aprueban solos).
7. Tras la retención (7 días) y sin alertas, las ganancias pasan a disponibles. Paga los retiros
   desde tu banca y márcalos pagados con la referencia en **Admin → Retiros**.
8. Revisa a diario **Admin → Fraude** y **Admin → Ledger** (debe decir "El ledger cuadra").

Antes de abrir al público revisa el checklist de [seguridad](seguridad.md).
