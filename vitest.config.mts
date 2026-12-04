import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import tsconfigPaths from "vite-tsconfig-paths";

// Los tests de integración usan una base de datos aparte que se resetea en cada corrida.
const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://cliply:cliply@127.0.0.1:5432/cliply_test?schema=public&connect_timeout=30";

export default defineConfig({
  plugins: [tsconfigPaths()],
  resolve: {
    alias: {
      "server-only": fileURLToPath(new URL("./tests/stubs/server-only.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    setupFiles: ["tests/setup.ts"],
    globalSetup: ["tests/global-setup.ts"],
    env: {
      DATABASE_URL: TEST_DATABASE_URL,
      NODE_ENV: "test",
      // Clave fija solo para tests (32 bytes en base64).
      ENCRYPTION_KEY: "BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=",
      TIKTOK_MODE: "mock",
      ANTHROPIC_API_KEY: "",
    },
    // Los tests de integración comparten la base: se ejecutan en serie.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
