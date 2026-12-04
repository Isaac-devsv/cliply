import { execSync } from "node:child_process";

/**
 * Prepara la base de datos de test aplicando las migraciones pendientes
 * (`migrate deploy` no borra nada; crea la base si no existe).
 * Cada test vacía las tablas que usa (ver tests/integration/helpers.ts).
 */
export default function setup() {
  const url =
    process.env.TEST_DATABASE_URL ??
    "postgresql://cliply:cliply@127.0.0.1:5432/cliply_test?schema=public&connect_timeout=30";
  if (!/_test\b|test/.test(new URL(url).pathname)) {
    throw new Error("TEST_DATABASE_URL debe apuntar a una base de datos de test");
  }
  execSync("pnpm exec prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: url, PRISMA_HIDE_UPDATE_MESSAGE: "1" },
    stdio: "pipe",
  });
}
