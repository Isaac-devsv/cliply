import { z } from "zod";

/** Datos para pagar al clipero. Se guardan cifrados (AES-256-GCM) en ClipperProfile. */
export const payoutDetailsSchema = z.discriminatedUnion("method", [
  z.object({
    method: z.literal("BANK_TRANSFER"),
    bankName: z.string().trim().min(2, { error: "Escribe el banco" }).max(80),
    accountHolder: z.string().trim().min(3, { error: "Escribe el titular" }).max(100),
    accountType: z.enum(["AHORRO", "CORRIENTE"], { error: "Elige el tipo de cuenta" }),
    accountNumber: z
      .string()
      .trim()
      .transform((v) => v.replace(/[\s-]/g, ""))
      .pipe(z.string().regex(/^\d{6,30}$/, { error: "Número de cuenta inválido (solo dígitos)" })),
  }),
  z.object({
    method: z.literal("MOBILE_WALLET"),
    provider: z
      .string()
      .trim()
      .min(2, { error: "Escribe la billetera (p. ej. Tigo Money)" })
      .max(60),
    accountHolder: z.string().trim().min(3, { error: "Escribe el titular" }).max(100),
    phone: z
      .string()
      .trim()
      .transform((v) => v.replace(/[\s-]/g, "").replace(/^\+?503/, ""))
      .pipe(
        z.string().regex(/^[67]\d{7}$/, { error: "Número de celular de El Salvador inválido" }),
      ),
  }),
]);
export type PayoutDetails = z.infer<typeof payoutDetailsSchema>;

export const PAYOUT_METHOD_LABELS = {
  BANK_TRANSFER: "Transferencia bancaria",
  MOBILE_WALLET: "Billetera móvil",
} as const;

export const PAYOUT_STATUS_LABELS = {
  REQUESTED: "Solicitado",
  PROCESSING: "En proceso",
  PAID: "Pagado",
  REJECTED: "Rechazado",
} as const;

/** Muestra solo los últimos 4 dígitos. */
export function maskPayoutDetails(d: PayoutDetails): string {
  if (d.method === "BANK_TRANSFER") {
    return `${d.bankName} · ${d.accountType === "AHORRO" ? "Ahorro" : "Corriente"} ••••${d.accountNumber.slice(-4)}`;
  }
  return `${d.provider} · ••••${d.phone.slice(-4)}`;
}
