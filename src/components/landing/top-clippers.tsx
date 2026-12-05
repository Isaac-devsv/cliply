import { Trophy } from "lucide-react";
import { formatNumber } from "@/lib/money";
import { getClipperRanking } from "@/server/stats/service";

/** "isaac_clips" → "isa•••ps": alias reconocible para su dueño, sin exponerlo completo. */
function maskAlias(raw: string) {
  const s = raw.replace(/^@/, "");
  if (s.length <= 4) return `${s[0] ?? "?"}•••`;
  return `${s.slice(0, 3)}•••${s.slice(-2)}`;
}

/**
 * Top de cliperos con datos reales (vistas verificadas de clips aprobados). Respeta la opción
 * de ocultarse del ranking. Si todavía no hay suficientes, la sección no se muestra.
 */
export async function TopClippers() {
  let rows: Awaited<ReturnType<typeof getClipperRanking>> = [];
  try {
    rows = (await getClipperRanking(5)).filter((r) => r.views > 0);
  } catch {
    return null; // Sin base de datos (p. ej. al compilar): la landing sigue funcionando.
  }
  if (rows.length < 3) return null;

  return (
    <section id="ranking" className="bg-ink relative scroll-mt-20 overflow-hidden text-white">
      <div className="bg-grid pointer-events-none absolute inset-0 opacity-50" aria-hidden="true" />
      <div className="relative mx-auto max-w-3xl px-4 py-24 text-center sm:px-6">
        <p className="bg-brand/15 text-brand mx-auto inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold">
          <Trophy className="size-3.5" /> Ranking
        </p>
        <h2 className="mt-4 text-4xl font-semibold sm:text-5xl">
          Los cliperos con <span className="accent text-brand text-glow">más vistas.</span>
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-white/60">
          Vistas verificadas con la API oficial de TikTok en clips aprobados.
        </p>
        <ol className="mt-12 space-y-3 text-left">
          {rows.map((r, i) => (
            <li
              key={r.userId}
              className={
                i === 0
                  ? "border-gradient flex items-center gap-4 rounded-2xl p-4 shadow-[0_0_50px_-20px_var(--brand)]"
                  : "flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.05] p-4"
              }
            >
              <span
                className={
                  i === 0
                    ? "bg-brand text-brand-foreground grid size-9 place-items-center rounded-xl font-semibold"
                    : "grid size-9 place-items-center rounded-xl bg-white/10 font-semibold text-white/80"
                }
              >
                {i + 1}
              </span>
              <span className="flex-1 truncate font-medium">
                @{maskAlias(r.username ?? r.publicCode)}
              </span>
              <span className="font-heading tabular-nums">
                {formatNumber(r.views)}{" "}
                <span className="text-sm font-normal text-white/50">vistas</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
