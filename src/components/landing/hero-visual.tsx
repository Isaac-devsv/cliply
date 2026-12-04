import { BadgeCheck, Eye, Heart, ShieldCheck } from "lucide-react";

/** Ilustración del hero hecha con HTML/CSS: un clip en un teléfono + tarjeta de ganancias. */
export function HeroVisual() {
  return (
    <div className="relative mx-auto w-full max-w-sm lg:max-w-none" aria-hidden="true">
      <div className="bg-brand/25 absolute -inset-6 -z-10 rounded-[3rem] blur-3xl" />
      <div className="border-primary bg-primary relative mx-auto aspect-[9/17] w-64 rounded-[2.5rem] border-[10px] shadow-2xl sm:w-72">
        <div className="relative h-full overflow-hidden rounded-[1.8rem] bg-[linear-gradient(160deg,oklch(0.35_0.06_265),oklch(0.2_0.03_265)_55%,oklch(0.3_0.1_130))]">
          {/* "video" */}
          <div className="absolute inset-x-6 top-16 h-40 rounded-2xl bg-[radial-gradient(circle_at_30%_30%,oklch(0.89_0.2_125/0.6),transparent_60%),radial-gradient(circle_at_70%_70%,oklch(0.65_0.13_220/0.5),transparent_55%)]" />
          <div className="absolute top-4 left-1/2 h-1.5 w-16 -translate-x-1/2 rounded-full bg-white/20" />
          <div className="absolute right-3 bottom-28 flex flex-col items-center gap-4 text-white/90">
            <Heart className="size-6" />
            <Eye className="size-6" />
          </div>
          <div className="absolute inset-x-4 bottom-5 space-y-2 text-white">
            <p className="text-sm font-semibold">@clipero.sv</p>
            <p className="text-xs text-white/80">El mejor momento del podcast de esta semana 🎙️</p>
            <span className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 text-[10px] font-medium">
              Contenido pagado
            </span>
          </div>
        </div>
      </div>

      <div className="border-border bg-card absolute top-10 -left-2 rounded-2xl border p-3 shadow-lg sm:-left-10">
        <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
          <ShieldCheck className="text-success size-3.5" /> Vistas verificadas
        </p>
        <p className="font-heading text-2xl font-bold tabular-nums">48,210</p>
      </div>

      <div className="border-border bg-card absolute -right-2 bottom-16 w-48 rounded-2xl border p-4 shadow-lg sm:-right-8">
        <p className="text-muted-foreground text-xs">Ganancia del clipero</p>
        <p className="font-heading text-2xl font-bold tabular-nums">$72.31</p>
        <p className="text-success mt-2 flex items-center gap-1 text-xs font-medium">
          <BadgeCheck className="size-3.5" /> Disponible en 7 días
        </p>
      </div>
    </div>
  );
}
