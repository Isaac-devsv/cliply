import type { PaymentProvider } from "./types";

export type ManualBankConfig = {
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  accountType: string;
};

/** Transferencia bancaria: el anunciante sube el comprobante y un admin la confirma. */
export function createManualProvider(config: ManualBankConfig): PaymentProvider {
  return {
    kind: "MANUAL",
    label: "Transferencia bancaria",
    available: true,
    requiresProof: true,
    async createIntent({ campaignReference, amountCents }) {
      return { kind: "bank_transfer", ...config, reference: campaignReference, amountCents };
    },
    async verifyWebhook() {
      throw new Error(
        "El adaptador manual no recibe webhooks: los depósitos los confirma un admin",
      );
    },
  };
}
