import { BadgeCheck, Clock, Link2, Lock, Megaphone, Wallet } from "lucide-react";

/**
 * Maquetas del panel para la landing. Son ilustraciones de la interfaz (marcadas como
 * "Vista de ejemplo"): los montos muestran cómo se ve, no son cifras reales de Cliply.
 */
function Frame({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div className="relative" aria-hidden="true">
      <div className="bg-brand/20 absolute -inset-6 rounded-[2.5rem] blur-3xl" />
      <div className="border-gradient relative rounded-[1.75rem] p-1.5 shadow-[0_40px_80px_-40px_rgb(0_0_0/0.9)]">
        <div className="bg-ink rounded-[1.4rem] p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-white/15" />
            <span className="size-2 rounded-full bg-white/15" />
            <span className="size-2 rounded-full bg-white/15" />
            <span className="ml-auto rounded-full bg-white/5 px-2 py-0.5 font-mono text-[10px] text-white/40">
              {label}
            </span>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

export function CampaignsMock() {
  const cards = [
    { tag: "Podcast", title: "Clips del episodio semanal", cpm: "$1.50", locked: false },
    { tag: "Música", title: "Lanzamiento de sencillo", cpm: "$2.25", locked: false },
    { tag: "Marca", title: "Campaña confidencial", cpm: "$1.80", locked: true },
  ];
  return (
    <Frame label="Vista de ejemplo · Explorar">
      <div className="grid gap-3">
        {cards.map((c) => (
          <div
            key={c.title}
            className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.05] p-3"
          >
            <span className="bg-brand/15 text-brand grid size-11 shrink-0 place-items-center rounded-xl">
              {c.locked ? <Lock className="size-5" /> : <Megaphone className="size-5" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-white/45">{c.tag}</p>
              <p className="truncate text-sm font-medium text-white">{c.title}</p>
            </div>
            <div className="text-right">
              <p className="text-brand font-heading text-lg font-semibold tabular-nums">{c.cpm}</p>
              <p className="text-[10px] text-white/40">por mil vistas</p>
            </div>
          </div>
        ))}
      </div>
    </Frame>
  );
}

export function SubmitMock() {
  return (
    <Frame label="Vista de ejemplo · Enviar clip">
      <div className="space-y-3">
        <p className="text-sm font-medium text-white">Enlace de tu video en TikTok</p>
        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2.5 text-sm text-white/55">
          <Link2 className="text-brand size-4" />
          <span className="truncate">tiktok.com/@tucuenta/video/…</span>
        </div>
        <label className="flex items-center gap-2 text-xs text-white/60">
          <span className="bg-brand text-brand-foreground grid size-4 place-items-center rounded">
            <BadgeCheck className="size-3" />
          </span>
          Activé la etiqueta de contenido pagado
        </label>
        <div className="bg-brand text-brand-foreground glow-brand rounded-xl py-2.5 text-center text-sm font-semibold">
          Enviar a revisión
        </div>
        <div className="grid grid-cols-3 gap-2 pt-1 text-center text-[11px]">
          {[
            ["Enviado", true],
            ["Revisión", true],
            ["Aprobado", false],
          ].map(([l, on]) => (
            <span
              key={String(l)}
              className={
                on
                  ? "bg-brand/15 text-brand rounded-lg py-1.5"
                  : "rounded-lg bg-white/5 py-1.5 text-white/40"
              }
            >
              {l}
            </span>
          ))}
        </div>
      </div>
    </Frame>
  );
}

export function EarningsMock() {
  const bars = [18, 26, 22, 34, 41, 38, 52, 47, 60, 72, 66, 80];
  return (
    <Frame label="Vista de ejemplo · Dinero">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3">
          <p className="flex items-center gap-1 text-[11px] text-white/50">
            <Wallet className="text-brand size-3.5" /> Disponible
          </p>
          <p className="font-heading mt-1 text-xl font-semibold text-white tabular-nums">$0.00</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3">
          <p className="flex items-center gap-1 text-[11px] text-white/50">
            <Clock className="size-3.5" /> En retención
          </p>
          <p className="font-heading mt-1 text-xl font-semibold text-white tabular-nums">$0.00</p>
        </div>
      </div>
      <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.05] p-3">
        <p className="text-[11px] text-white/50">Vistas verificadas por día</p>
        <div className="mt-3 flex h-24 items-end gap-1.5">
          {bars.map((h, i) => (
            <span
              key={i}
              className={
                i === bars.length - 1 ? "bg-brand flex-1 rounded-t" : "flex-1 rounded-t bg-white/15"
              }
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      </div>
    </Frame>
  );
}
