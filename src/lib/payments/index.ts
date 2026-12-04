import "server-only";
import type { PaymentProviderKind } from "@prisma/client";
import { env } from "@/lib/env";
import { createManualProvider } from "./manual";
import type { PaymentProvider } from "./types";
import { createWompiProvider } from "./wompi";

export * from "./types";

const providers: Record<PaymentProviderKind, PaymentProvider> = {
  MANUAL: createManualProvider({
    bankName: env.MANUAL_BANK_NAME,
    accountHolder: env.MANUAL_BANK_ACCOUNT_HOLDER,
    accountNumber: env.MANUAL_BANK_ACCOUNT_NUMBER,
    accountType: env.MANUAL_BANK_ACCOUNT_TYPE,
  }),
  WOMPI: createWompiProvider({ appId: env.WOMPI_APP_ID, apiSecret: env.WOMPI_API_SECRET }),
};

export function getPaymentProvider(kind: PaymentProviderKind): PaymentProvider {
  return providers[kind];
}

/** Proveedor por defecto (PAYMENT_PROVIDER); si no está disponible, cae al manual. */
export function getDefaultPaymentProvider(): PaymentProvider {
  const preferred = providers[env.PAYMENT_PROVIDER === "wompi" ? "WOMPI" : "MANUAL"];
  return preferred.available ? preferred : providers.MANUAL;
}
