# Seguridad de Cliply

Resumen de las defensas implementadas y del checklist antes de operar con dinero real.

## Defensas en la aplicación

| Riesgo                 | Defensa                                                                                                                                                                                                                                                                                                   |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Robo de sesión / XSS   | React escapa todo el contenido; no se usa `dangerouslySetInnerHTML`. CSP restrictiva (`frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `form-action` limitado). Enlaces externos con `rel="noopener noreferrer"`; los enlaces a videos pasan por `safeVideoHref` (solo https de TikTok). |
| Clickjacking           | `X-Frame-Options: DENY` + `frame-ancestors 'none'`.                                                                                                                                                                                                                                                       |
| CSRF                   | Server actions: Next valida `Origin` contra `Host`. Cookies `SameSite=Lax`. OAuth de TikTok con `state` aleatorio de un solo uso ligado al usuario y comparado en tiempo constante.                                                                                                                       |
| Acceso indebido (IDOR) | Cada página usa `requireRole` y cada action `assertRole`; toda consulta de recursos ajenos filtra por dueño (`advertiserId`, `clipperId`). Los comprobantes solo se sirven al dueño o a un admin. Nadie puede asignarse ADMIN (solo `ADMIN_EMAILS`).                                                      |
| Inyección SQL          | Prisma parametriza todo; el único SQL dinámico (`lockRow`) acepta solo nombres de tabla tipados.                                                                                                                                                                                                          |
| Entradas maliciosas    | Zod en cada action y route handler; archivos validados por firma (magic bytes), tamaño y extensión; nombres de archivo generados por el servidor.                                                                                                                                                         |
| Fuerza bruta / abuso   | Límite de frecuencia **persistente en Postgres** (sirve con varias instancias): login por correo (5 por correo y 20 por IP cada 15 min), envíos, retiros, cambio de datos de pago, IA, exportación y conexión de TikTok.                                                                                  |
| Secretos               | Tokens de TikTok y datos de pago cifrados con AES-256-GCM (`ENCRYPTION_KEY`). Los logs registran solo códigos de error, nunca tokens, correos ni cuerpos de respuesta. La exportación de datos enmascara la cuenta bancaria.                                                                              |
| Dinero                 | Ledger de doble entrada con claves de idempotencia, saldos calculados, cuentas no negativas y triggers de solo inserción. Retención de 7 días + scoring antifraude antes de liberar. Pagos y aprobaciones siempre por un humano.                                                                          |
| Jobs                   | `/api/cron/*` exige `Authorization: Bearer CRON_SECRET` (comparación en tiempo constante). Las herramientas de desarrollo están bloqueadas en producción.                                                                                                                                                 |
| Fuga por caché         | Paneles y API con `Cache-Control: private, no-store`.                                                                                                                                                                                                                                                     |
| Dependencias           | `pnpm audit` sin vulnerabilidades conocidas (overrides para `postcss`, `effect` y `deepmerge-ts`; nodemailer ≥ 10.0.10).                                                                                                                                                                                  |
| Transporte             | HSTS (2 años, preload) y `upgrade-insecure-requests` en producción.                                                                                                                                                                                                                                       |

Encabezados adicionales: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` sin cámara/micrófono/geolocalización/pago, `Cross-Origin-Opener-Policy: same-origin`, sin `X-Powered-By`.

### Limitaciones conocidas

- `script-src` incluye `'unsafe-inline'` porque Next inyecta scripts de hidratación sin nonce. Migrar a CSP con nonce (middleware) cuando el tráfico lo justifique.
- La IP para los límites sale de `X-Forwarded-For`: detrás de Vercel/Cloudflare es confiable; en un servidor propio, configura el proxy para sobrescribir ese encabezado.

## Checklist antes de producción

1. `ENABLE_DEV_LOGIN=false` (de todos modos se ignora con `NODE_ENV=production`).
2. Secretos nuevos y largos: `AUTH_SECRET` (`openssl rand -base64 32`), `ENCRYPTION_KEY` (32 bytes en base64), `CRON_SECRET`. Guárdalos solo en el gestor de variables del hosting.
3. **No pierdas `ENCRYPTION_KEY`**: sin ella no se pueden leer tokens ni datos de pago. Respáldala fuera del hosting.
4. Base de datos con TLS (`?sslmode=require`), usuario sin permisos de superusuario y respaldos diarios.
5. `ADMIN_EMAILS` solo con correos con 2FA activado (Google).
6. Dominio con HTTPS; `APP_URL` y `TIKTOK_REDIRECT_URI` con el dominio final.
7. Activa el WAF / protección DDoS del proveedor (Vercel Firewall o Cloudflare).
8. Revisa `AuditLog` y las solicitudes de eliminación en Admin → Usuarios cada semana.
