import "server-only";
import { headers } from "next/headers";

/** IP del cliente según el proxy (Vercel/NGINX ponen la real primero). Solo para límites. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (fwd || h.get("x-real-ip") || "desconocida").slice(0, 64);
}
