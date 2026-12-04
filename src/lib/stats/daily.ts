/**
 * Serie de vistas por día (zona America/El_Salvador, UTC−6 fijo, sin horario de verano).
 * Las vistas de TikTok son acumuladas: para cada video tomamos el máximo del día y
 * restamos el máximo anterior. Así un día sin snapshot no "pierde" vistas: se suman
 * al siguiente día que sí tenga dato.
 */
const SV_OFFSET_MS = 6 * 60 * 60 * 1000;

export function svDayKey(d: Date): string {
  return new Date(d.getTime() - SV_OFFSET_MS).toISOString().slice(0, 10);
}

export type SnapshotPoint = { submissionId: string; viewCount: number; capturedAt: Date };
export type DailyPoint = { day: string; views: number };

export function dailyViews(snapshots: SnapshotPoint[], days: number, now: Date): DailyPoint[] {
  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i--) keys.push(svDayKey(new Date(now.getTime() - i * 86_400_000)));
  const first = keys[0] ?? "";
  const totals = new Map(keys.map((k) => [k, 0]));

  const bySub = new Map<string, SnapshotPoint[]>();
  for (const s of snapshots) {
    const list = bySub.get(s.submissionId) ?? [];
    list.push(s);
    bySub.set(s.submissionId, list);
  }
  for (const list of bySub.values()) {
    list.sort((a, b) => a.capturedAt.getTime() - b.capturedAt.getTime());
    let prev = 0;
    for (const s of list) {
      const day = svDayKey(s.capturedAt);
      const value = Math.max(prev, s.viewCount); // las vistas nunca bajan
      if (day >= first && totals.has(day)) {
        totals.set(day, (totals.get(day) ?? 0) + (value - prev));
      }
      prev = value;
    }
  }
  return keys.map((day) => ({ day, views: totals.get(day) ?? 0 }));
}
