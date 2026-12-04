import { applyBps } from "@/lib/money";

/**
 * Cálculo de una ganancia a partir del último snapshot. Es acumulativo: compara el total
 * pagado hasta ahora con lo que corresponde al total de vistas, así el redondeo a centavos
 * nunca pierde ni duplica dinero entre periodos.
 *
 * - Vistas nuevas = vistas del snapshot − vistas ya contabilizadas (nunca negativas).
 * - Bruto = ⌊vistasTotales × CPM / 1000⌋ − bruto ya contabilizado,
 *   limitado por lo que queda del tope por clip y por el saldo del escrow.
 * - Las ganancias anuladas cuentan como contabilizadas: esas vistas no se vuelven a pagar.
 */
export type EarningCalcInput = {
  snapshotViews: number;
  /** Suma de verifiedViews de todas las ganancias previas del envío (incluidas anuladas). */
  accountedViews: number;
  /** Suma de grossCents de todas las ganancias previas del envío (incluidas anuladas). */
  accountedGrossCents: number;
  cpmCents: number;
  perClipCapCents: number;
  clipperShareBps: number;
  escrowCents: number;
};

export type EarningCalc = {
  newViews: number;
  grossCents: number;
  clipperCents: number;
  platformCents: number;
  /** Qué limitó el bruto, si algo lo hizo. */
  limitedBy: "cap" | "escrow" | null;
};

export function calculateEarning(i: EarningCalcInput): EarningCalc {
  const newViews = Math.max(0, i.snapshotViews - i.accountedViews);
  const target = Math.floor((Math.max(i.snapshotViews, i.accountedViews) * i.cpmCents) / 1000);
  const raw = Math.max(0, target - i.accountedGrossCents);
  const capLeft = Math.max(0, i.perClipCapCents - i.accountedGrossCents);
  const escrow = Math.max(0, i.escrowCents);

  let gross = raw;
  let limitedBy: EarningCalc["limitedBy"] = null;
  if (gross > capLeft) {
    gross = capLeft;
    limitedBy = "cap";
  }
  if (gross > escrow) {
    gross = escrow;
    limitedBy = "escrow";
  }
  const clipperCents = applyBps(gross, i.clipperShareBps);
  return {
    newViews,
    grossCents: gross,
    clipperCents,
    platformCents: gross - clipperCents,
    limitedBy,
  };
}
