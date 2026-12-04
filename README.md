# Cliply

Marketplace de clipping para El Salvador: los anunciantes pagan solo por vistas verificadas con la API
oficial de TikTok y los cliperos ganan por cada mil vistas.

> Estado: **fase 1 (base)**. El README completo (jobs, TikTok live, e2e) llega en la fase 7.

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

### Cómo entrar

- **Magic link:** escribe tu correo en `/ingresar` y abre el enlace desde Mailpit (http://localhost:8025).
- **Login de desarrollo:** con `ENABLE_DEV_LOGIN=true` aparecen botones para entrar como Admin, Anunciante
  o Clipero sin correo. Nunca funciona en producción.
- **Admin:** los correos listados en `ADMIN_EMAILS` reciben el rol ADMIN al registrarse
  (por defecto `admin@cliply.local`).
- **Google:** opcional; define `AUTH_GOOGLE_ID` y `AUTH_GOOGLE_SECRET`.

## Scripts

| Script                                                 | Qué hace                 |
| ------------------------------------------------------ | ------------------------ |
| `pnpm dev`                                             | Servidor de desarrollo   |
| `pnpm build`                                           | Build de producción      |
| `pnpm lint` / `pnpm typecheck`                         | ESLint / TypeScript      |
| `pnpm test`                                            | Tests unitarios (Vitest) |
| `pnpm format`                                          | Prettier                 |
| `pnpm db:up` / `db:migrate` / `db:reset` / `db:studio` | Base de datos            |

## Documentación

- [docs/arquitectura.md](docs/arquitectura.md): módulos y flujo del dinero
- [docs/decisiones.md](docs/decisiones.md): decisiones tomadas ante ambigüedades
