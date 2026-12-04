import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { STORAGE_KEY_RE, mimeForKey } from "@/lib/uploads";
import { readStored } from "@/server/storage";

/** Sirve comprobantes solo al anunciante dueño del depósito o a un admin. */
export async function GET(_req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("No autorizado", { status: 401 });

  const { key: parts } = await ctx.params;
  const key = parts.join("/");
  const mime = mimeForKey(key);
  if (!STORAGE_KEY_RE.test(key) || !mime) return new NextResponse("No encontrado", { status: 404 });

  const deposit = await db.deposit.findFirst({
    where: { proofUrl: key },
    select: { advertiserId: true },
  });
  const allowed = deposit && (user.roles.includes("ADMIN") || deposit.advertiserId === user.id);
  if (!allowed) return new NextResponse("No encontrado", { status: 404 });

  try {
    const data = await readStored(key);
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": mime,
        "Content-Disposition": `inline; filename="comprobante.${key.split(".").pop()}"`,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new NextResponse("No encontrado", { status: 404 });
  }
}
