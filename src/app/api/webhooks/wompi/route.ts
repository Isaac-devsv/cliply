import { NextResponse } from "next/server";
import { getPaymentProvider } from "@/lib/payments";

/**
 * Webhook de Wompi (stub). Cuando el adaptador esté implementado:
 * verifyWebhook() valida la firma → confirmDeposit() (idempotente) registra el dinero.
 */
export async function POST() {
  const provider = getPaymentProvider("WOMPI");
  if (!provider.available) {
    return NextResponse.json({ error: "Wompi no está habilitado" }, { status: 501 });
  }
  return NextResponse.json({ error: "No implementado" }, { status: 501 });
}
