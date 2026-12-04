import type { PaymentProviderKind } from "@prisma/client";

export type BankInstructions = {
  kind: "bank_transfer";
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  accountType: string;
  /** Concepto que el anunciante debe escribir en la transferencia. */
  reference: string;
  amountCents: number;
};

export type CheckoutRedirect = { kind: "redirect"; url: string };

export type PaymentIntent = BankInstructions | CheckoutRedirect;

/** Evento ya verificado (firma válida) que llega por webhook. */
export type VerifiedPaymentEvent = {
  providerRef: string;
  depositId: string;
  status: "CONFIRMED" | "FAILED";
  amountCents: number;
};

/**
 * Proveedor de pagos de entrada. El dinero solo entra al ledger cuando un depósito
 * se confirma (por un admin en `manual`, o por un webhook verificado en pasarelas).
 */
export interface PaymentProvider {
  readonly kind: PaymentProviderKind;
  readonly label: string;
  /** false si faltan credenciales o el adaptador aún es un stub. */
  readonly available: boolean;
  /** true si el anunciante debe subir un comprobante que un admin revisa. */
  readonly requiresProof: boolean;
  createIntent(input: {
    campaignId: string;
    campaignReference: string;
    amountCents: number;
  }): Promise<PaymentIntent>;
  /** Verifica la firma del webhook y lo traduce. Lanza si es inválido. */
  verifyWebhook(rawBody: string, headers: Headers): Promise<VerifiedPaymentEvent>;
}

export class PaymentProviderUnavailableError extends Error {
  constructor(label: string) {
    super(`El método de pago ${label} no está disponible todavía`);
    this.name = "PaymentProviderUnavailableError";
  }
}
