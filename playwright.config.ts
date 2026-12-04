import { defineConfig } from "@playwright/test";

/**
 * E2E del flujo completo en modo mock, contra una base propia (`cliply_e2e`) que se
 * siembra antes de correr. Usa el Edge/Chrome instalado (no descarga navegadores).
 */
const PORT = 3100;
export const E2E_DATABASE_URL =
  process.env.E2E_DATABASE_URL ??
  "postgresql://cliply:cliply@127.0.0.1:5432/cliply_e2e?schema=public";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: process.env.PW_CHANNEL ?? (process.platform === "win32" ? "msedge" : "chrome"),
    locale: "es-SV",
    timezoneId: "America/El_Salvador",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `pnpm exec next dev -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 240_000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: E2E_DATABASE_URL,
      NEXT_DIST_DIR: ".next-e2e",
      ENABLE_DEV_LOGIN: "true",
      TIKTOK_MODE: "mock",
      // Ejercita el almacenamiento en Postgres (el que se usa en Vercel).
      STORAGE_DRIVER: "db",
      ANTHROPIC_API_KEY: "",
      APP_URL: `http://localhost:${PORT}`,
      AUTH_URL: `http://localhost:${PORT}`,
    },
  },
});
