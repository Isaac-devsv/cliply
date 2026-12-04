import { PaymentProviderUnavailableError, type PaymentProvider } from "./types";

export type WompiConfig = { appId: string; apiSecret: string };

/**
 * Stub de Wompi El Salvador. Queda listo el contrato; para conectarlo:
 *  1. createIntent: crear un "Enlace de pago" con la API de Wompi (monto, referencia = id del
 *     depósito) y devolver { kind: "redirect", url }.
 *  2. verifyWebhook: validar la firma del evento con WOMPI_API_SECRET, consultar la transacción
 *     a la API (no confiar solo en el cuerpo) y devolver el evento normalizado.
 *  3. La ruta /api/webhooks/wompi llama a confirmDeposit(), que es idempotente.
 */
export function createWompiProvider(config: WompiConfig): PaymentProvider {
  const label = "Wompi";
  return {
    kind: "WOMPI",
    label,
    // Aun con credenciales sigue deshabilitado hasta implementar los dos métodos.
    available: false,
    requiresProof: false,
    async createIntent() {
      void config;
      throw new PaymentProviderUnavailableError(label);
    },
    async verifyWebhook() {
      throw new PaymentProviderUnavailableError(label);
    },
  };
}
