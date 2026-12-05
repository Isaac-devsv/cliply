import { BadgeCheck, Play } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Muro de clips verticales (9:16) inclinado detrás del hero. Todo es CSS: sin fotos de
 * personas ni cifras, solo la idea de "muchos clips publicándose a la vez".
 */
const TAGS = ["Podcast", "Gaming", "Música", "Marca", "Stream", "Comedia", "Deportes", "Tech"];

const FILLS = [
  "radial-gradient(120% 80% at 20% 10%, color-mix(in oklch, var(--brand) 55%, transparent), transparent 60%), linear-gradient(160deg, var(--ink-2), var(--ink))",
  "radial-gradient(90% 70% at 80% 90%, color-mix(in oklch, var(--brand) 35%, transparent), transparent 65%), linear-gradient(200deg, #1b1f2a, var(--ink))",
  "conic-gradient(from 210deg at 70% 30%, color-mix(in oklch, var(--brand) 40%, transparent), transparent 35%, color-mix(in oklch, white 8%, transparent) 60%, transparent), var(--ink-2)",
  "linear-gradient(170deg, color-mix(in oklch, white 14%, transparent), transparent 45%), radial-gradient(80% 60% at 30% 80%, color-mix(in oklch, var(--brand) 28%, transparent), transparent 70%), var(--ink)",
  "radial-gradient(70% 50% at 50% 40%, color-mix(in oklch, var(--brand) 22%, transparent), transparent 70%), repeating-linear-gradient(135deg, color-mix(in oklch, white 4%, transparent) 0 12px, transparent 12px 24px), var(--ink-2)",
];

function ClipCard({ i }: { i: number }) {
  return (
    <div
      className="relative aspect-[9/16] w-full overflow-hidden rounded-2xl border border-white/10 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.8)]"
      style={{ background: FILLS[i % FILLS.length] }}
    >
      <span className="absolute top-2.5 left-2.5 rounded-full bg-black/40 px-2 py-0.5 text-[10px] font-medium text-white/80 backdrop-blur">
        {TAGS[i % TAGS.length]}
      </span>
      <span className="absolute inset-0 grid place-items-center">
        <span className="grid size-10 place-items-center rounded-full bg-white/10 backdrop-blur">
          <Play className="size-4 fill-white/80 text-white/80" />
        </span>
      </span>
      <div className="absolute inset-x-2.5 bottom-2.5 space-y-1.5">
        <div className="space-y-1">
          <span className="block h-1.5 w-3/4 rounded-full bg-white/25" />
          <span className="block h-1.5 w-1/2 rounded-full bg-white/15" />
        </div>
        <div className="h-0.5 overflow-hidden rounded-full bg-white/15">
          <span className="bg-brand block h-full" style={{ width: `${30 + ((i * 37) % 60)}%` }} />
        </div>
        {i % 3 === 0 && (
          <span className="text-brand inline-flex items-center gap-1 text-[10px] font-semibold">
            <BadgeCheck className="size-3" /> Verificado
          </span>
        )}
      </div>
    </div>
  );
}

export function ClipWall({ className }: { className?: string }) {
  const columns = 6;
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden [mask-image:radial-gradient(ellipse_70%_60%_at_50%_45%,transparent_15%,black_75%)]",
        className,
      )}
    >
      <div className="absolute top-1/2 left-1/2 grid w-[150%] -translate-x-1/2 -translate-y-1/2 -rotate-12 grid-cols-4 gap-4 opacity-70 sm:w-[125%] md:grid-cols-6 lg:w-[115%]">
        {Array.from({ length: columns }, (_, col) => (
          <div key={col} className={cn("overflow-hidden", col >= 4 && "hidden md:block")}>
            <div
              className={cn(
                "flex flex-col gap-4",
                col % 2 === 0 ? "animate-clip-up" : "animate-clip-down",
              )}
              style={{ animationDuration: `${38 + col * 6}s` }}
            >
              {/* Dos copias de la misma columna para que el bucle no tenga salto. */}
              {[0, 1].map((copy) =>
                Array.from({ length: 5 }, (_, k) => (
                  <ClipCard key={`${copy}-${k}`} i={col * 5 + k} />
                )),
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
