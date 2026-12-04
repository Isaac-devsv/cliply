import { expect, test, type Page } from "@playwright/test";

/**
 * Flujo completo en modo mock:
 * anunciante crea y fondea → admin confirma → clipero conecta TikTok y envía →
 * admin aprueba → jobs miden vistas y liberan → clipero ve su dinero →
 * anunciante ve resultados y su resumen → el ledger cuadra.
 */

// PNG 1×1 válido (el servidor valida la firma del archivo).
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);
const TITLE = `Campaña e2e ${Date.now().toString(36)}`;

async function loginAs(page: Page, who: "Admin" | "Anunciante" | "Clipero") {
  await page.context().clearCookies();
  await page.goto("/ingresar");
  await page.getByRole("button", { name: who, exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/ingresar"));
}

/** Los diálogos de confirmación nativos se aceptan solos. */
test.beforeEach(({ page }) => {
  page.on("dialog", (d) => d.accept());
});

test("flujo completo: campaña → clip → vistas → dinero", async ({ page }) => {
  // 1. El anunciante crea la campaña con el asistente.
  await loginAs(page, "Anunciante");
  await page.goto("/anunciante/campanas/nueva");
  await page.getByLabel("Título de la campaña").fill(TITLE);
  await page.getByLabel("Objetivo").fill("Probar el flujo completo de Cliply de punta a punta");
  await page
    .getByLabel("Descripción")
    .fill(
      "Campaña de prueba automatizada: clips cortos del material fuente con llamada a la acción.",
    );
  await page.getByLabel("Tipo de anunciante").selectOption("BRAND");
  await page.getByRole("button", { name: /Siguiente/ }).click();

  await page.getByLabel("Enlace 1").fill("https://drive.google.com/drive/folders/e2e");
  await page.getByRole("button", { name: /Siguiente/ }).click();

  await page.getByRole("button", { name: /Generar brief/ }).click();
  await expect(page.getByLabel("Resumen")).not.toBeEmpty();
  await page.getByRole("button", { name: /Siguiente/ }).click();

  await page.getByLabel("Presupuesto total (USD)").fill("200");
  await page.getByLabel("CPM: pago por cada 1,000 vistas").fill("3");
  await page.getByLabel("Tope por clip (USD)").fill("50");
  await page.getByRole("button", { name: /Siguiente/ }).click();

  await page.getByRole("checkbox", { name: /no es contenido político/ }).check();
  await page.getByRole("button", { name: /Siguiente/ }).click();
  await page.getByRole("button", { name: "Continuar al fondeo" }).click();

  // 2. Fondeo por transferencia con comprobante.
  await page.waitForURL(/\/fondear/);
  await page.locator('input[name="proof"]').setInputFiles({
    name: "comprobante.png",
    mimeType: "image/png",
    buffer: PNG,
  });
  await page.getByRole("button", { name: "Enviar comprobante" }).click();
  await page.waitForURL(/fondeo=enviado/);
  const campaignUrl = new URL(page.url()).pathname;
  await expect(page.getByText("Recibimos tu comprobante")).toBeVisible();

  // 3. El admin confirma el depósito → la campaña se activa.
  await loginAs(page, "Admin");
  await page.goto("/admin/depositos");
  const deposit = page.locator("li").filter({ hasText: TITLE }).first();
  await deposit.getByLabel("Referencia bancaria de la transferencia").fill("E2E-REF-001");
  await deposit.getByRole("button", { name: "Confirmar depósito" }).click();
  await expect(page.getByText("No hay depósitos pendientes")).toBeVisible();

  // 4. El clipero (ya conectado a TikTok simulado) envía un clip.
  await loginAs(page, "Clipero");
  await page.goto("/clipero/campanas");
  await page.getByRole("link", { name: TITLE }).first().click();
  await page.getByRole("button", { name: /Usar un video de prueba/ }).click();
  await page.getByRole("checkbox", { name: /Contenido de marca/ }).check();
  await page.getByRole("button", { name: "Enviar clip" }).click();
  await expect(page.getByText("¡Clip enviado! Lo revisaremos pronto.")).toBeVisible();

  // 5. El admin aprueba el clip (la moderación automática corre en segundo plano).
  await loginAs(page, "Admin");
  await expect(async () => {
    await page.goto("/admin/revision");
    await expect(page.getByText(TITLE).first()).toBeVisible({ timeout: 2_000 });
    await expect(page.getByRole("button", { name: "Aprobar" }).first()).toBeEnabled({
      timeout: 2_000,
    });
  }).toPass({ timeout: 60_000 });
  const review = page.locator("li").filter({ hasText: TITLE }).first();
  await review.getByRole("button", { name: "Aprobar" }).click();
  await expect(
    page.locator("li, tr").filter({ hasText: TITLE }).filter({ hasText: "Aprobado" }).first(),
  ).toBeVisible();

  // 6. Jobs: 48 h después, medir vistas y liberar ignorando la retención.
  await page.goto("/admin");
  await page.getByLabel("Simular horas después").fill("48");
  await page.getByText("Ignorar retención").click();
  await page.getByRole("button", { name: /Correr/ }).click();
  await expect(page.getByText(/^Listo: /)).toBeVisible();

  // 7. El clipero ve su dinero.
  await loginAs(page, "Clipero");
  await page.goto("/clipero/billetera");
  await expect(page.getByRole("heading", { name: "Tu dinero" })).toBeVisible();
  await expect(page.getByText(TITLE).first()).toBeVisible();

  // 8. El anunciante ve resultados y genera el resumen de campaña.
  await loginAs(page, "Anunciante");
  await page.goto(campaignUrl);
  await expect(page.getByRole("heading", { name: "Resultados" })).toBeVisible();
  await page.getByRole("button", { name: "Resumen de campaña" }).click();
  await expect(page.getByText("Lo más importante")).toBeVisible();
  await expect(page.getByText(/vistas verificadas pagadas|clips aprobados/).first()).toBeVisible();

  // 9. El ledger cuadra.
  await loginAs(page, "Admin");
  await page.goto("/admin/ledger");
  await expect(page.getByText("El ledger cuadra")).toBeVisible();
});

test("el perfil, los ajustes y la privacidad cargan para el clipero", async ({ page }) => {
  await loginAs(page, "Clipero");
  await page.goto("/cuenta/perfil");
  await expect(page.getByText(/^C\d{7}$/).first()).toBeVisible();
  await page.goto("/cuenta/ajustes");
  await expect(page.getByRole("heading", { name: "Datos de la cuenta" })).toBeVisible();
  await page.goto("/cuenta/privacidad");
  await expect(page.getByRole("switch")).toHaveAttribute("aria-checked", "true");
});

test("las rutas privadas exigen sesión y rol", async ({ page }) => {
  await page.context().clearCookies();
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/ingresar/);
  await loginAs(page, "Clipero");
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/sin-permiso/);
});
