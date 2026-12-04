/**
 * Simulador de alcance de la landing. Solo estimaciones de marketing:
 * NUNCA se usa para pagar (los pagos salen de vistas verificadas por la API).
 */

export const DEFAULT_CLIPPER_SHARE_BPS = 7500;
/** Factor de vistas orgánicas que no se cobran (tras el tope por clip o fuera de la campaña). */
export const ORGANIC_UPLIFT = 1.3;
/** Vistas promedio supuestas por clip para estimar cuántos clips se necesitan. */
export const AVG_VIEWS_PER_CLIP = { low: 2_000, high: 10_000 } as const;

export type ReachEstimate = {
  /** Vistas verificadas que el presupuesto paga por completo. */
  paidViews: number;
  /** Rango de alcance total estimado (pagadas + orgánicas no cobradas). */
  reachLow: number;
  reachHigh: number;
  /** Rango de clips necesarios para consumir el presupuesto. */
  clipsLow: number;
  clipsHigh: number;
  /** Parte del presupuesto que va a los cliperos (centavos). */
  clipperPoolCents: number;
  /** Lo que gana un clipero por cada mil vistas (centavos). */
  clipperCpmCents: number;
};

export function estimateReach(
  budgetCents: number,
  cpmCents: number,
  clipperShareBps = DEFAULT_CLIPPER_SHARE_BPS,
): ReachEstimate {
  if (!Number.isSafeInteger(budgetCents) || budgetCents < 0)
    throw new RangeError("Presupuesto inválido");
  if (!Number.isSafeInteger(cpmCents) || cpmCents <= 0) throw new RangeError("CPM inválido");

  const paidViews = Math.floor((budgetCents * 1000) / cpmCents);
  const reachHigh = Math.floor(paidViews * ORGANIC_UPLIFT);
  return {
    paidViews,
    reachLow: paidViews,
    reachHigh,
    clipsLow: paidViews === 0 ? 0 : Math.max(1, Math.ceil(paidViews / AVG_VIEWS_PER_CLIP.high)),
    clipsHigh: paidViews === 0 ? 0 : Math.max(1, Math.ceil(paidViews / AVG_VIEWS_PER_CLIP.low)),
    clipperPoolCents: Math.floor((budgetCents * clipperShareBps) / 10_000),
    clipperCpmCents: Math.floor((cpmCents * clipperShareBps) / 10_000),
  };
}
