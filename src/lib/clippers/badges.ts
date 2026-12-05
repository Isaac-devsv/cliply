/**
 * Rango e insignias del perfil público de un clipero. Todo se calcula con datos verificados
 * (clips aprobados y vistas medidas con la API oficial); nada se declara a mano.
 * El "rango" es distinto del nivel interno (`ClipperProfile.level`), por eso usa otros nombres.
 */

export type TierKey = "NEW" | "RISING" | "PRO" | "ELITE" | "LEGEND";

export const TIERS: readonly { key: TierKey; label: string; minViews: number }[] = [
  { key: "NEW", label: "Nuevo", minViews: 0 },
  { key: "RISING", label: "Emergente", minViews: 10_000 },
  { key: "PRO", label: "Pro", minViews: 100_000 },
  { key: "ELITE", label: "Élite", minViews: 1_000_000 },
  { key: "LEGEND", label: "Leyenda", minViews: 10_000_000 },
];

export function tierFor(verifiedViews: number) {
  let i = 0;
  for (let j = 0; j < TIERS.length; j++) if (verifiedViews >= TIERS[j]!.minViews) i = j;
  const tier = TIERS[i]!;
  const next = TIERS[i + 1] ?? null;
  const progress = next
    ? Math.min(1, (verifiedViews - tier.minViews) / (next.minViews - tier.minViews))
    : 1;
  return { ...tier, next, progress };
}

export type BadgeInput = {
  approvedClips: number;
  verifiedViews: number;
  campaigns: number;
  tiktokConnected: boolean;
  rank: number | null;
  followers: number;
};

export type Badge = { key: string; label: string; description: string; earned: boolean };

const RULES: readonly {
  key: string;
  label: string;
  description: string;
  test: (s: BadgeInput) => boolean;
}[] = [
  {
    key: "tiktok",
    label: "TikTok conectado",
    description: "Conectó su cuenta con el inicio de sesión oficial de TikTok.",
    test: (s) => s.tiktokConnected,
  },
  {
    key: "first-clip",
    label: "Primer clip",
    description: "Tiene su primer clip aprobado.",
    test: (s) => s.approvedClips >= 1,
  },
  {
    key: "clips-10",
    label: "10 clips",
    description: "10 clips aprobados.",
    test: (s) => s.approvedClips >= 10,
  },
  {
    key: "clips-50",
    label: "50 clips",
    description: "50 clips aprobados.",
    test: (s) => s.approvedClips >= 50,
  },
  {
    key: "views-10k",
    label: "10K vistas",
    description: "10,000 vistas verificadas.",
    test: (s) => s.verifiedViews >= 10_000,
  },
  {
    key: "views-100k",
    label: "100K vistas",
    description: "100,000 vistas verificadas.",
    test: (s) => s.verifiedViews >= 100_000,
  },
  {
    key: "views-1m",
    label: "1M vistas",
    description: "Un millón de vistas verificadas.",
    test: (s) => s.verifiedViews >= 1_000_000,
  },
  {
    key: "multi-campaign",
    label: "Multicampaña",
    description: "Clips aprobados en 3 campañas o más.",
    test: (s) => s.campaigns >= 3,
  },
  {
    key: "top-10",
    label: "Top 10",
    description: "Entre los 10 primeros del ranking de Cliply.",
    test: (s) => s.rank !== null && s.rank <= 10,
  },
  {
    key: "community",
    label: "Con comunidad",
    description: "10 personas o más lo siguen en Cliply.",
    test: (s) => s.followers >= 10,
  },
];

export function badgesFor(s: BadgeInput): Badge[] {
  return RULES.map(({ test, ...b }) => ({ ...b, earned: test(s) }));
}
