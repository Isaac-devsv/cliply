/**
 * Antifraude por reglas (MVP). Cada señal suma puntos; el puntaje se limita a 0–100.
 * Con puntaje ≥ FRAUD_THRESHOLD la ganancia queda retenida y se abre un FraudFlag.
 */

export const FRAUD_THRESHOLD = 70;

export type FraudSignals = {
  /** Vistas nuevas del periodo y horas que abarca. */
  newViews: number;
  periodHours: number;
  /** Vistas por hora promedio del clipero en sus otros clips (null si no hay historial). */
  clipperAvgViewsPerHour: number | null;
  /** Días desde que la cuenta se conectó a Cliply (la API no expone la antigüedad real). */
  accountAgeDays: number;
  followerCount: number;
  totalViews: number;
  totalLikes: number;
  /** Envíos del mismo video por otros usuarios. */
  sameVideoOtherUsers: number;
  /** Envíos del mismo video por el mismo usuario a otras campañas. */
  sameVideoOtherCampaigns: number;
};

export type FraudResult = { score: number; reasons: string[] };

export function scoreFraud(s: FraudSignals): FraudResult {
  let score = 0;
  const reasons: string[] = [];
  const add = (points: number, reason: string) => {
    score += points;
    reasons.push(reason);
  };

  // 1. Crecimiento por hora anormal frente a la media del clipero.
  if (s.clipperAvgViewsPerHour !== null && s.periodHours > 0 && s.newViews >= 1_000) {
    const rate = s.newViews / s.periodHours;
    const base = Math.max(s.clipperAvgViewsPerHour, 50);
    if (rate > base * 10)
      add(40, `Crecimiento de ${Math.round(rate)} vistas/h, más de 10× su media`);
    else if (rate > base * 5)
      add(25, `Crecimiento de ${Math.round(rate)} vistas/h, más de 5× su media`);
  }

  // 2. Cuenta nueva o con muy pocos seguidores frente a sus vistas.
  if (s.accountAgeDays < 30) add(15, "Cuenta conectada hace menos de 30 días");
  if (s.totalViews >= 5_000 && s.totalViews > Math.max(s.followerCount, 1) * 100) {
    add(30, "Vistas desproporcionadas frente a sus seguidores (más de 100×)");
  }

  // 3. Relación likes/vistas fuera de rango.
  if (s.totalViews >= 1_000) {
    const ratio = s.totalLikes / s.totalViews;
    if (ratio < 0.005) add(30, "Muy pocos likes para sus vistas (< 0.5 %)");
    else if (ratio > 0.35) add(25, "Demasiados likes para sus vistas (> 35 %)");
  }

  // 4. Mismo video en varias campañas o por varios usuarios.
  if (s.sameVideoOtherUsers > 0) add(60, "El mismo video fue enviado por otro usuario");
  if (s.sameVideoOtherCampaigns > 0) add(30, "El mismo video fue enviado a varias campañas");

  return { score: Math.min(100, score), reasons };
}
