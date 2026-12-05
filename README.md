# Cliply

Marketplace de clipping para El Salvador: los anunciantes pagan solo por vistas verificadas con la API
oficial de TikTok y los cliperos ganan por cada mil vistas.

> Estado: **MVP completo** (fases 1–7). Funciona de punta a punta en modo mock; para operar con TikTok real
> sigue [docs/puesta-en-marcha.md](docs/puesta-en-marcha.md).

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
pnpm db:seed                  # datos de demostración (opcional; --reset para volver a sembrar)
pnpm dev                      # http://localhost:3000
```

### Datos de demostración

`pnpm db:seed` crea 2 anunciantes, 10 cliperos, 4 campañas fondeadas (una confidencial, con 5 postulaciones), 15 clips en distintos estados,
10 días de vistas, ganancias retenidas y liberadas, un retiro pagado, uno pendiente una alerta de fraude y 3 solicitudes de beta pendientes.
Todo pasa por los servicios reales: el ledger cuadra en 0. Con el login de desarrollo entra como
`admin@cliply.local`, `anunciante@cliply.local` (Podcast Cuscatleco) o `clipero@cliply.local`.
`pnpm db:seed --reset` **borra** la base antes de sembrar (bloqueado en producción).

### Tu cuenta

El menú de cuenta (al pie de la barra lateral, o el avatar en celular) tiene **Perfil**, **Ajustes**,
**Privacidad**, **Dinero**, cambio de rol / **Agregar cuenta** y **Cerrar sesión**. Cliply solo tiene modo oscuro.
Cada usuario tiene un código público (`C1234567`) que se usa en el ranking y en soporte en lugar del correo.
En Privacidad puedes ocultarte del ranking, descargar tus datos (JSON) o pedir la eliminación de la cuenta.

### Flujo completo

1. Entra como **Anunciante** (ya tiene la identidad verificada en el seed) y crea una campaña en `/anunciante/campanas/nueva`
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
   **Dinero** (`/clipero/billetera`), agrega datos de pago y pide un retiro; el admin lo marca pagado en `/admin/retiros`.
9. El anunciante ve sus vistas por día y pulsa **Resumen de campaña** (IA, o resumen automático sin clave).
10. El anunciante cancela la campaña (o espera a que venza y corre `pnpm jobs:run close`): el escrow sobrante vuelve
    a su saldo. `pnpm ledger:check` confirma que el ledger suma 0.

### IA y pagos

- **IA (Brief Builder):** define `ANTHROPIC_API_KEY`. El modelo se elige con `ANTHROPIC_MODEL`
  (por defecto `claude-opus-5-5`). Sin clave, la app usa una plantilla editable y el flujo sigue igual.
- **Transferencias:** `MANUAL_BANK_*` define los datos bancarios que ve el anunciante.
- **Comprobantes:** con `STORAGE_DRIVER=fs` se guardan en `UPLOAD_DIR` (por defecto `storage/`, ignorada por git);
  con `STORAGE_DRIVER=db`, en Postgres (para Vercel). Nunca son públicos: solo los ve el anunciante dueño y los admins.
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
- **Admin:** los correos listados en `ADMIN_EMAILS` reciben el rol ADMIN al entrar
  (por defecto `admin@cliply.local`). Es la única forma de obtenerlo.

### Beta privada

Con `BETA_MODE=true` (por defecto) solo entran los admins y las personas admitidas. Quien quiera probar
Cliply llena **Prueba la beta** (`/beta`) como clipero o anunciante; tú revisas en **Admin → Solicitudes**,
los contactas por correo y pulsas **Admitir** (se envía un correo de bienvenida). Los anunciantes de
**Gobierno** y **Campaña electoral/partido** siempre requieren revisión reforzada, también con la beta apagada.
Con `BETA_MODE=false` el registro se abre y las demás solicitudes se aprueban solas.
`SUPPORT_EMAIL` es el correo que ven los usuarios en **Cómo funciona**.

### Campañas confidenciales

El anunciante puede marcar una campaña como **confidencial**: los cliperos ven solo un título y una
descripción públicos, se postulan, y el anunciante decide en **Postulaciones** a quién admite. Solo los
admitidos ven el brief y pueden enviar clips. El seed incluye una ("Anuncio sorpresa de un podcast salvadoreño").

### Mensajes

Cliperos y anunciantes conversan dentro de Cliply, una conversación por campaña y clipero
(**Mensajes** en el menú de cada panel, con contador de no leídos). El clipero escribe desde la campaña
("Escribir al anunciante"); en las confidenciales, solo después de postularse. El anunciante escribe desde
**Clips** o **Postulaciones** a quien envió clips o se postuló. Nunca se muestra el correo de nadie. La
conversación se actualiza sola cada 8 segundos mientras está abierta.

Los cliperos también pueden escribirse entre sí desde el **perfil público** del ranking.

### Perfil público y seguidores

En el panel del clipero, cada fila del **ranking** abre un widget con el perfil público: rango
(Nuevo → Emergente → Pro → Élite → Leyenda, por vistas verificadas), insignias, puesto en el ranking,
vistas, clips aprobados, seguidores de TikTok y de Cliply, temas y cuentas conectadas, con botones para
**seguir** y **enviar mensaje**. Quien se oculta del ranking en Privacidad tampoco tiene perfil público.

### Panel del anunciante

Lista "Pon tu cuenta en marcha" (verificación de identidad → primera campaña → fondeo → primer clip aprobado),
ocho métricas con su explicación (CPM efectivo, vistas pagadas, escrow, campañas activas, depositado,
pagado a cliperos, comisión de Cliply y clips aprobados), vistas por día y el presupuesto usado de cada
campaña reciente.

- **Google:** opcional; define `AUTH_GOOGLE_ID` y `AUTH_GOOGLE_SECRET`.

### Campañas, academia y anuncios (para cliperos)

- **Explorar** tiene pestañas _Activas_ y _Finalizadas_. Cada tarjeta muestra el pago por mil vistas, el
  presupuesto restante (escrow real), tipo, red (por ahora solo TikTok) y fecha de cierre.
- En el detalle de una campaña, **Cómo participar** guía en 4 pasos (leer el brief, conectar TikTok,
  enviar el clip, clip aprobado) y **Top clips** muestra los clips aprobados con más vistas verificadas
  (sin el @ de quien se ocultó del ranking). El anunciante ve los mismos Top clips en su campaña.
- **Aprende a clipear** (`/clipero/aprende`): 7 guías escritas; el avance se guarda en el navegador.
- **Anuncios**: el admin publica avisos (para todos, cliperos o anunciantes, con opción de fijarlos) en
  `/admin/anuncios`; cada rol los lee en su sección _Anuncios_ con contador de no leídos.

### Verificación de identidad (sin datos fiscales)

Es lo único que Cliply pide para operar. El clipero la hace en `/clipero/verificacion` antes de su
primer retiro y el anunciante en `/anunciante/verificacion` antes de fondear una campaña: nombre, DUI
(con dígito verificador) o pasaporte, fecha de nacimiento (18+), fotos del documento y una selfie. Las
fotos y el número se guardan **cifrados**; solo un admin los ve en `/admin/verificaciones`, donde
aprueba o rechaza con motivo (se puede reenviar). Sin identidad aprobada, pedir un retiro o subir un
comprobante de depósito se rechaza.

### Fotos de perfil

Cualquier usuario sube su foto en **Perfil** (PNG, JPG o WebP, máx. 2 MB). Se ve en el menú, los
mensajes, la comunidad, el ranking y el perfil público.

### Comunidad

En `/clipero/comunidad` los cliperos tienen tres canales: **Anuncios de campaña** (solo lectura: el
_Cliply Bot_ publica cada campaña nueva apenas se activa, también las confidenciales con su cara
pública), **Chat general** y **Hola, soy nuevo** (al entrar por primera vez se publica tu saludo y el bot
responde con la bienvenida, el enlace a Aprende a clipear y las mentorías de los viernes). Además, cada
campaña nueva se avisa por correo a todos los cliperos (se puede desactivar en Privacidad → Correos; en
local los correos llegan a Mailpit).

**Chats de campaña:** el anunciante marca _Solicitar chat de campaña para la comunidad_ al crear la
campaña o en su detalle; el admin lo crea y modera en `/admin/comunidad`. Entran el anunciante y los
cliperos que pueden ver la campaña.

Todos los chats (canales y mensajes directos) admiten **emojis y GIFs**. Los GIFs usan GIPHY: define
`GIPHY_API_KEY` (gratis en developers.giphy.com); sin ella, el selector avisa que no están activados.

### Soporte

Cliperos y anunciantes abren tickets en **Soporte** (categoría, asunto, mensaje y captura opcional) y
los siguen en las pestañas _Abiertos_ / _Resueltos_. El equipo responde, resuelve o reabre en
`/admin/soporte`. Hay contador de respuestas nuevas en el menú.

## Scripts

| Script                                                   | Qué hace                                    |
| -------------------------------------------------------- | ------------------------------------------- |
| `pnpm dev`                                               | Servidor de desarrollo                      |
| `pnpm build`                                             | Build de producción                         |
| `pnpm build:prod`                                        | Migraciones + build (para el hosting)       |
| `pnpm db:seed [--reset]`                                 | Datos de demostración                       |
| `pnpm test:e2e`                                          | Flujo completo en el navegador (Playwright) |
| `pnpm lint` / `pnpm typecheck`                           | ESLint / TypeScript                         |
| `pnpm test`                                              | Tests unitarios y de integración (Vitest)   |
| `pnpm ledger:check`                                      | Verifica que el ledger cuadre (suma 0)      |
| `pnpm jobs:run [snapshots\|close\|release\|notify\|all]` | Corre los jobs en local (ver abajo)         |
| `pnpm email:preview`                                     | Envía a Mailpit una muestra de cada correo  |
| `pnpm format`                                            | Prettier                                    |
| `pnpm db:up` / `db:migrate` / `db:reset` / `db:studio`   | Base de datos                               |

## Jobs

En producción, Vercel Cron llama a `/api/cron/snapshots` (cada 6 h), `/api/cron/close`, `/api/cron/release`
y `/api/cron/notify` (diarios; `notify` reenvía los correos de campañas nuevas que no salieron al activarse), según `vercel.json` (en Vercel Hobby usa `.github/workflows/cron.yml`), con `Authorization: Bearer $CRON_SECRET`. Sin `CRON_SECRET` las rutas responden 503.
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

`pnpm test:e2e` corre el flujo completo en el navegador (Playwright con el Edge/Chrome instalado): levanta un
servidor en el puerto 3100 contra la base `cliply_e2e`, la siembra y recorre anunciante → admin → clipero → jobs →
dinero → resumen → ledger. Corre `pnpm test` y `pnpm test:e2e` por separado.

> En Windows usa `127.0.0.1` en lugar de `localhost` en las URLs de Postgres: `localhost` intenta IPv6
> primero y abrir conexiones se vuelve muy lento.

## Documentación

- [docs/arquitectura.md](docs/arquitectura.md): módulos y flujo del dinero
- [docs/decisiones.md](docs/decisiones.md): decisiones tomadas ante ambigüedades
- [docs/seguridad.md](docs/seguridad.md): defensas implementadas y checklist de producción
- [docs/puesta-en-marcha.md](docs/puesta-en-marcha.md): hosting, correo, TikTok real, jobs y primer día de operación
