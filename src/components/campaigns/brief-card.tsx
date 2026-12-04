import { Sparkles } from "lucide-react";
import type { CampaignBrief } from "@/lib/campaigns/schema";
import { formatUSD } from "@/lib/money";

export function BriefCard({ brief }: { brief: CampaignBrief }) {
  return (
    <section className="border-border bg-card rounded-2xl border p-5" aria-labelledby="brief-title">
      <h2 id="brief-title" className="mb-3 flex items-center gap-2 text-lg font-semibold">
        <Sparkles className="text-muted-foreground size-4" aria-hidden="true" />
        Brief para cliperos
        <span className="text-muted-foreground text-xs font-normal">
          {brief.source === "ai" ? "· generado con IA y revisado por el anunciante" : "· plantilla"}
        </span>
      </h2>
      <p className="text-sm leading-relaxed">{brief.summary}</p>
      <div className="mt-4 grid gap-5 text-sm sm:grid-cols-2">
        <div>
          <h3 className="mb-1.5 font-medium">Ideas de gancho (primeros 3 s)</h3>
          <ol className="text-muted-foreground list-decimal space-y-1 pl-5">
            {brief.hooks.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ol>
        </div>
        <div>
          <h3 className="mb-1.5 font-medium">Qué evitar</h3>
          <ul className="text-muted-foreground list-disc space-y-1 pl-5">
            {brief.avoid.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </div>
      </div>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-muted-foreground text-xs">Tono</dt>
          <dd>{brief.tone}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">Duración</dt>
          <dd>
            {brief.durationSeconds.min}–{brief.durationSeconds.max} segundos
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs">CPM sugerido</dt>
          <dd>
            {formatUSD(brief.suggestedCpmCents)} ({formatUSD(brief.cpmRange.minCents)}–
            {formatUSD(brief.cpmRange.maxCents)})
          </dd>
        </div>
      </dl>
      {brief.hashtags.length > 0 && (
        <p className="text-muted-foreground mt-3 text-sm">{brief.hashtags.join(" ")}</p>
      )}
    </section>
  );
}
