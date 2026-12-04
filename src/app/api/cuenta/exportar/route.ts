import { getCurrentUser } from "@/lib/auth/guards";
import { limit } from "@/server/rate-limit";
import { exportUserData } from "@/server/account/service";

export const dynamic = "force-dynamic";

/** Descarga de tus datos personales en JSON (solo los tuyos; nunca tokens). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response("No autenticado", { status: 401 });
  if (!(await limit(`export:${user.id}`, 5, 3_600_000))) {
    return new Response("Demasiadas descargas. Prueba más tarde.", { status: 429 });
  }
  const data = await exportUserData(user.id);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="cliply-datos-${user.publicCode}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
