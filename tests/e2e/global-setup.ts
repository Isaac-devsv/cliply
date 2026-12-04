import { execSync } from "node:child_process";
import { E2E_DATABASE_URL } from "../../playwright.config";

/** Migra y siembra la base de e2e (nunca la de desarrollo). */
export default function setup() {
  if (!/e2e|test/.test(new URL(E2E_DATABASE_URL).pathname)) {
    throw new Error("E2E_DATABASE_URL debe apuntar a una base de pruebas");
  }
  const env = { ...process.env, DATABASE_URL: E2E_DATABASE_URL, PRISMA_HIDE_UPDATE_MESSAGE: "1" };
  execSync("pnpm exec prisma migrate deploy", { env, stdio: "pipe" });
  execSync("pnpm db:seed --reset", { env, stdio: "inherit" });
}
