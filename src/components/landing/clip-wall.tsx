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
      className="relative aspect-[9/16] w-full overflow-hidden rounded-2xl border border-white/10"
      style={{ background: FILLS[i % FILLS.length] }}
    >
      <span className="absolute top-2.5 left-2.5 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white/80">
        {TAGS[i % TAGS.length]}
      </span>
      <span className="absolute inset-0 grid place-items-center">
        <span className="grid size-10 place-items-center rounded-full bg-white/15">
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

/**
 * Rendimiento: sin backdrop-filter, sin máscaras ni sombras por tarjeta (obligan a repintar
 * en cada cuadro). Solo se anima transform en columnas promovidas a su propia capa, así el
 * movimiento lo hace la GPU. En celular se muestran 3 columnas; en escritorio, 5.
 */
export function ClipWall({ className }: { className?: string }) {
  const columns = 5;
  const perColumn = 4;
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden [contain:strict]",
        className,
      )}
    >
      <div className="absolute top-1/2 left-1/2 grid w-[140%] -translate-x-1/2 -translate-y-1/2 -rotate-12 grid-cols-3 gap-4 opacity-60 sm:w-[120%] md:grid-cols-5 lg:w-[105%]">
        {Array.from({ length: columns }, (_, col) => (
          <div key={col} className={cn("overflow-hidden", col >= 3 && "hidden md:block")}>
            <div
              className={cn(
                "flex flex-col gap-4 will-change-transform",
                col % 2 === 0 ? "animate-clip-up" : "animate-clip-down",
              )}
              style={{ animationDuration: `${44 + col * 7}s` }}
            >
              {/* Dos copias de la misma columna para que el bucle no tenga salto. */}
              {[0, 1].map((copy) =>
                Array.from({ length: perColumn }, (_, k) => (
                  <ClipCard key={`${copy}-${k}`} i={col * perColumn + k} />
                )),
              )}
            </div>
          </div>
        ))}
      </div>
      {/* Desvanecido hacia los bordes con capas fijas (más barato que mask-image). */}
      <div className="absolute inset-0 bg-[linear-gradient(to_bottom,var(--ink)_0%,transparent_22%,transparent_78%,var(--ink)_100%)]" />
    </div>
  );
}
