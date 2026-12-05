import { ExternalLink, Heart, Play, Star } from "lucide-react";
import { TikTokIcon } from "@/components/brand/tiktok-icon";
import { formatCompactNumber, formatUSD } from "@/lib/money";
import { safeVideoHref } from "@/lib/tiktok/url";
import type { TopClip } from "@/server/campaigns/top-clips";

/** Galería de los clips con más vistas verificadas de la campaña (prueba social y referencia). */
export function TopClips({
  clips,
  showEarnings = true,
  emptyText,
}: {
  clips: TopClip[];
  showEarnings?: boolean;
  emptyText: string;
}) {
  return (
    <section className="border-border bg-card rounded-2xl border p-5" aria-labelledby="top-title">
      <h2 id="top-title" className="mb-1 flex items-center gap-2 text-lg font-semibold">
        <Star className="text-brand fill-brand size-4" aria-hidden="true" /> Top clips
      </h2>
      <p className="text-muted-foreground mb-4 text-sm">
        Los clips aprobados con más vistas verificadas. Úsalos como referencia de lo que funciona.
      </p>
      {clips.length === 0 ? (
        <p className="border-border text-muted-foreground rounded-xl border border-dashed p-6 text-center text-sm">
          {emptyText}
        </p>
      ) : (
        <ol className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
          {clips.map((c, i) => (
            <li key={c.submissionId} className="w-40 shrink-0 snap-start sm:w-44">
              <a
                href={safeVideoHref(c.videoUrl)}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="group focus-visible:ring-ring/50 block rounded-2xl outline-none focus-visible:ring-3"
                aria-label={`Ver en TikTok el clip ${i + 1}${c.username ? ` de @${c.username}` : ""}`}
              >
                <div className="bg-muted relative aspect-[9/16] overflow-hidden rounded-2xl">
                  {c.thumbnailUrl ? (
                    // Miniatura de TikTok (https). No usamos next/image para no proxiar terceros.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={c.thumbnailUrl}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="from-brand/20 to-muted grid size-full place-items-center bg-gradient-to-b">
                      <TikTokIcon className="text-foreground/70 size-10" />
                    </div>
                  )}
                  <span className="bg-background/80 absolute top-2 left-2 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold backdrop-blur">
                    #{i + 1}
                  </span>
                  <span className="bg-background/70 absolute right-2 bottom-2 grid size-8 place-items-center rounded-full opacity-0 backdrop-blur transition-opacity group-hover:opacity-100">
                    <Play className="size-4" aria-hidden="true" />
                  </span>
                </div>
                <p className="mt-2 line-clamp-2 text-xs leading-snug">
                  {c.caption || (c.username ? `@${c.username}` : "Clip aprobado")}
                </p>
                <dl className="text-muted-foreground mt-1.5 space-y-0.5 text-xs tabular-nums">
                  <div className="flex items-center justify-between">
                    <dt className="sr-only">Vistas verificadas</dt>
                    <dd className="text-foreground flex items-center gap-1 font-semibold">
                      <Play className="size-3" aria-hidden="true" />
                      {formatCompactNumber(c.views)}
                    </dd>
                    <dt className="sr-only">Me gusta por vista</dt>
                    <dd className="flex items-center gap-1" title="Me gusta ÷ vistas">
                      <Heart className="size-3" aria-hidden="true" />
                      {((c.likes / c.views) * 100).toFixed(1)}%
                    </dd>
                  </div>
                  {showEarnings && (
                    <div className="flex items-center justify-between">
                      <dt>Ganó</dt>
                      <dd className="text-brand font-semibold">{formatUSD(c.earnedCents)}</dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <dt className="sr-only">Clipero</dt>
                    <dd className="truncate">{c.username ? `@${c.username}` : "Clipero"}</dd>
                    <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
                  </div>
                </dl>
              </a>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
