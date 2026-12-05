import Image from "next/image";
import { BadgeCheck, Eye, ShieldCheck } from "lucide-react";

/** Visual del hero: el isotipo 3D flotando sobre tinta, con tarjetas de vidrio de métricas. */
export function HeroVisual() {
  return (
    <div
      className="relative mx-auto aspect-square w-full max-w-md lg:max-w-none"
      aria-hidden="true"
    >
      {/* Resplandor y anillo */}
      <div className="bg-brand/25 absolute inset-[18%] rounded-full blur-[90px]" />
      <div className="absolute inset-[6%] rounded-full border border-white/[0.06]" />
      <div className="absolute inset-[20%] rounded-full border border-white/[0.05]" />

      <Image
        src="/brand/cliply-icon-3d.webp"
        alt=""
        width={1254}
        height={1254}
        priority
        sizes="(min-width: 1024px) 520px, 80vw"
        className="animate-float relative z-10 mx-auto w-[78%] translate-y-[8%] [mask-image:radial-gradient(closest-side,black_62%,transparent_100%)] mix-blend-screen"
      />

      <div className="glass absolute top-[6%] left-0 z-20 rounded-2xl px-4 py-3 shadow-2xl sm:-left-4">
        <p className="flex items-center gap-1.5 text-xs text-white/60">
          <ShieldCheck className="text-brand size-3.5" /> Vistas verificadas
        </p>
        <p className="font-heading mt-0.5 text-2xl font-semibold tracking-[-0.03em] text-white tabular-nums">
          48,210
        </p>
      </div>

      <div className="glass absolute right-0 bottom-[10%] z-20 w-44 rounded-2xl p-3.5 shadow-2xl sm:-right-2 sm:w-52 sm:p-4">
        <p className="text-xs text-white/60">Ganancia del clipero</p>
        <p className="font-heading mt-0.5 text-2xl font-semibold tracking-[-0.03em] text-white tabular-nums">
          $72.31
        </p>
        <p className="text-brand mt-2 flex items-center gap-1 text-xs font-medium">
          <BadgeCheck className="size-3.5" /> Disponible en 7 días
        </p>
      </div>

      <div className="glass absolute bottom-[4%] left-[8%] z-20 flex items-center gap-2 rounded-full px-3 py-1.5 text-xs text-white/80">
        <Eye className="text-brand size-3.5" /> API oficial de TikTok
      </div>
    </div>
  );
}
