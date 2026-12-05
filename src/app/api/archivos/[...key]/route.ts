import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import {
  AVATAR_KEY_RE,
  IDENTITY_KEY_RE,
  STORAGE_KEY_RE,
  SUPPORT_KEY_RE,
  imageMimeForKey,
  mimeForKey,
} from "@/lib/uploads";
import { readIdentityFile, readImageFile, readStored } from "@/server/storage";

const SAFE_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy":
    "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
  "Cache-Control": "private, no-store",
};

/**
 * Sirve archivos privados:
 *  - comprobantes: al anunciante dueño del depósito o a un admin;
 *  - documentos de identidad (cifrados): solo a un admin.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ key: string[] }> }) {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("No autorizado", { status: 401 });

  const { key: parts } = await ctx.params;
  const key = parts.join("/");

  // Avatares: cualquier usuario con sesión. Capturas de soporte: su autor o un admin.
  if (AVATAR_KEY_RE.test(key) || SUPPORT_KEY_RE.test(key)) {
    const imgMime = imageMimeForKey(key)!;
    if (SUPPORT_KEY_RE.test(key) && !user.roles.includes("ADMIN")) {
      const owns = await db.supportMessage.findFirst({
        where: { attachmentKey: key, ticket: { userId: user.id } },
        select: { id: true },
      });
      if (!owns) return new NextResponse("No encontrado", { status: 404 });
    }
    try {
      const data = await readImageFile(key);
      return new NextResponse(new Uint8Array(data), {
        headers: {
          ...SAFE_HEADERS,
          "Content-Type": imgMime,
          "Content-Disposition": "inline",
          ...(AVATAR_KEY_RE.test(key) ? { "Cache-Control": "private, max-age=86400, immutable" } : {}),
        },
      });
    } catch {
      return new NextResponse("No encontrado", { status: 404 });
    }
  }

  const mime = mimeForKey(key);
  if (!mime) return new NextResponse("No encontrado", { status: 404 });

  if (IDENTITY_KEY_RE.test(key)) {
    if (!user.roles.includes("ADMIN")) return new NextResponse("No encontrado", { status: 404 });
    try {
      const data = await readIdentityFile(key);
      return new NextResponse(new Uint8Array(data), {
        headers: { ...SAFE_HEADERS, "Content-Type": mime, "Content-Disposition": "inline" },
      });
    } catch {
      return new NextResponse("No encontrado", { status: 404 });
    }
  }

  if (!STORAGE_KEY_RE.test(key)) return new NextResponse("No encontrado", { status: 404 });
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
        ...SAFE_HEADERS,
        "Content-Type": mime,
        "Content-Disposition": `inline; filename="comprobante.${key.split(".").pop()}"`,
      },
    });
  } catch {
    return new NextResponse("No encontrado", { status: 404 });
  }
}
