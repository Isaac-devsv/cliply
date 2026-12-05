"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Dialog as DialogPrimitive } from "radix-ui";
import {
  Check,
  Copy,
  Lock,
  MessageCircle,
  ShieldCheck,
  Trophy,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { formatCompactNumber, formatNumber } from "@/lib/money";
import { cn } from "@/lib/utils";
import {
  getClipperProfileAction,
  setFollowAction,
  startDirectConversationAction,
} from "@/server/actions/clippers";
import type { PublicClipperProfile } from "@/server/clippers/profile";
import { initialActionState } from "@/server/actions/types";

const memberSince = new Intl.DateTimeFormat("es-SV", {
  month: "short",
  year: "numeric",
  timeZone: "America/El_Salvador",
});

function initialsOf(name: string) {
  const clean = name.replace(/^@/, "").trim();
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? clean[1] ?? "")).toUpperCase() || "C";
}

/**
 * Perfil público de un clipero en un widget: rango, insignias, estadísticas verificadas,
 * cuentas conectadas y acciones (seguir y enviar mensaje). Se carga al abrirse.
 */
export function ClipperProfileDialog({
  clipperId,
  onOpenChange,
  canMessage,
}: {
  /** null = cerrado. */
  clipperId: string | null;
  onOpenChange: (open: boolean) => void;
  /** Solo los cliperos pueden escribir a otros cliperos. */
  canMessage: boolean;
}) {
  const [profile, setProfile] = useState<PublicClipperProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, startLoading] = useTransition();

  useEffect(() => {
    if (!clipperId) return;
    setProfile(null);
    setError(null);
    startLoading(async () => {
      const r = await getClipperProfileAction(clipperId);
      if (r.ok) setProfile(r.profile);
      else setError(r.message);
    });
  }, [clipperId]);

  return (
    <DialogPrimitive.Root open={clipperId !== null} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
        <DialogPrimitive.Content
          className="border-border bg-card text-card-foreground data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 fixed top-1/2 left-1/2 z-50 flex max-h-[min(90dvh,48rem)] w-[calc(100vw-1.5rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-3xl border shadow-2xl"
          aria-describedby={undefined}
        >
          <div className="border-border flex items-center justify-between border-b px-5 py-3.5">
            <DialogPrimitive.Title className="font-heading text-base font-semibold">
              Perfil público
            </DialogPrimitive.Title>
            <DialogPrimitive.Close asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-9 rounded-full"
                aria-label="Cerrar"
              >
                <X />
              </Button>
            </DialogPrimitive.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
            {profile ? (
              <ProfileBody
                profile={profile}
                canMessage={canMessage}
                onFollowChange={(following, followers) =>
                  setProfile((p) =>
                    p ? { ...p, followers, viewer: { ...p.viewer, following } } : p,
                  )
                }
              />
            ) : error ? (
              <p className="text-muted-foreground py-10 text-center text-sm">{error}</p>
            ) : (
              <ProfileSkeleton busy={loading} />
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function ProfileSkeleton({ busy }: { busy: boolean }) {
  return (
    <div className="animate-pulse space-y-5" aria-busy={busy} aria-label="Cargando perfil">
      <div className="flex items-center gap-4">
        <div className="bg-muted size-16 rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="bg-muted h-5 w-40 rounded" />
          <div className="bg-muted h-4 w-24 rounded" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="bg-muted h-16 rounded-2xl" />
        ))}
      </div>
      <div className="bg-muted h-24 rounded-2xl" />
    </div>
  );
}

function ProfileBody({
  profile: p,
  canMessage,
  onFollowChange,
}: {
  profile: PublicClipperProfile;
  canMessage: boolean;
  onFollowChange: (following: boolean, followers: number) => void;
}) {
  const [copied, setCopied] = useState(false);
  const [following, startFollow] = useTransition();
  const [msgState, msgAction, msgPending] = useActionState(
    startDirectConversationAction,
    initialActionState,
  );
  useEffect(() => {
    if (!msgState.ok && msgState.message) toast.error(msgState.message);
  }, [msgState]);

  const earned = p.badges.filter((b) => b.earned).length;
  const tiktok = p.accounts.find((a) => a.platform === "TIKTOK");

  const stats: [string, string][] = [
    [
      "Ranking",
      p.rank.position ? `#${formatNumber(p.rank.position)} de ${formatNumber(p.rank.total)}` : "—",
    ],
    ["Vistas verificadas", formatCompactNumber(p.stats.verifiedViews)],
    ["Clips aprobados", formatNumber(p.stats.approvedClips)],
    [
      "Seguidores TikTok",
      p.stats.tiktokFollowers === null ? "—" : formatCompactNumber(p.stats.tiktokFollowers),
    ],
    ["Seguidores en Cliply", formatNumber(p.followers)],
    ["Miembro desde", memberSince.format(new Date(p.memberSince))],
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="bg-brand/15 text-brand ring-brand/40 grid size-16 shrink-0 place-items-center rounded-full font-mono text-lg font-bold ring-2"
        >
          {initialsOf(p.displayName)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-heading truncate text-xl font-bold">{p.displayName}</p>
            <span className="border-brand/40 bg-brand/10 text-brand inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold">
              <Trophy className="size-3" aria-hidden="true" /> {p.tier.label}
            </span>
          </div>
          {p.name && p.displayName !== p.name && (
            <p className="text-muted-foreground truncate text-sm">{p.name}</p>
          )}
          <div className="mt-1.5 flex items-center gap-2 text-xs">
            <span className="text-muted-foreground font-mono tracking-wider uppercase">
              ID público
            </span>
            <span className="bg-muted rounded px-1.5 py-0.5 font-mono">{p.publicCode}</span>
            <button
              type="button"
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 rounded px-1 py-0.5"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(p.publicCode);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                } catch {
                  toast.error("No se pudo copiar");
                }
              }}
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? "Copiado" : "Copiar"}
            </button>
          </div>
        </div>
      </div>

      {p.viewer.isSelf ? (
        <p className="border-border bg-muted/40 text-muted-foreground rounded-2xl border px-4 py-3 text-sm">
          Así ven tu perfil los demás. Puedes ocultarte del ranking en{" "}
          <Link href="/cuenta/privacidad" className="text-foreground underline underline-offset-4">
            Privacidad
          </Link>
          .
        </p>
      ) : (
        <div className="flex gap-2">
          {canMessage && (
            <form action={msgAction} className="flex-1">
              <input type="hidden" name="clipperId" value={p.id} />
              <Button type="submit" variant="brand" className="h-11 w-full" disabled={msgPending}>
                <MessageCircle aria-hidden="true" />
                {msgPending ? "Abriendo…" : "Enviar mensaje"}
              </Button>
            </form>
          )}
          <Button
            type="button"
            variant={p.viewer.following ? "outline" : canMessage ? "outline" : "brand"}
            className={cn("h-11", canMessage ? "flex-1" : "w-full")}
            disabled={following}
            aria-pressed={p.viewer.following}
            onClick={() =>
              startFollow(async () => {
                const r = await setFollowAction(p.id, !p.viewer.following);
                if (r.ok) onFollowChange(r.following, r.followers);
                else toast.error(r.message);
              })
            }
          >
            {p.viewer.following ? (
              <UserCheck aria-hidden="true" />
            ) : (
              <UserPlus aria-hidden="true" />
            )}
            {p.viewer.following ? "Siguiendo" : "Seguir"}
          </Button>
        </div>
      )}

      {p.bio && <p className="text-sm leading-relaxed">{p.bio}</p>}

      <section aria-labelledby="pp-stats">
        <h3
          id="pp-stats"
          className="text-muted-foreground mb-2 font-mono text-[11px] tracking-[0.14em] uppercase"
        >
          Estadísticas
        </h3>
        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {stats.map(([k, v]) => (
            <div key={k} className="border-border bg-background/40 rounded-2xl border px-3 py-2.5">
              <dt className="text-muted-foreground text-xs">{k}</dt>
              <dd className="font-heading mt-0.5 truncate font-bold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-3">
          <div className="text-muted-foreground mb-1 flex justify-between text-xs">
            <span>Rango {p.tier.label}</span>
            <span>
              {p.tier.next
                ? `${formatCompactNumber(p.tier.next.minViews)} vistas para ${p.tier.next.label}`
                : "Rango máximo"}
            </span>
          </div>
          <div
            className="bg-muted h-1.5 overflow-hidden rounded-full"
            role="progressbar"
            aria-label={`Progreso hacia el siguiente rango`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(p.tier.progress * 100)}
          >
            <div
              className="bg-brand h-full rounded-full"
              style={{ width: `${p.tier.progress * 100}%` }}
            />
          </div>
        </div>
      </section>

      <section aria-labelledby="pp-badges">
        <h3
          id="pp-badges"
          className="text-muted-foreground mb-2 flex justify-between font-mono text-[11px] tracking-[0.14em] uppercase"
        >
          Insignias{" "}
          <span className="tabular-nums">
            {earned} de {p.badges.length}
          </span>
        </h3>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {p.badges.map((b) => (
            <li
              key={b.key}
              title={b.description}
              className={cn(
                "flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs",
                b.earned
                  ? "border-brand/40 bg-brand/10 text-foreground"
                  : "border-border text-muted-foreground opacity-60",
              )}
            >
              {b.earned ? (
                <ShieldCheck className="text-brand size-4 shrink-0" aria-hidden="true" />
              ) : (
                <Lock className="size-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate font-medium">{b.label}</span>
              <span className="sr-only">
                {b.earned ? " (obtenida)" : " (bloqueada)"}: {b.description}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="pp-accounts">
        <h3
          id="pp-accounts"
          className="text-muted-foreground mb-2 font-mono text-[11px] tracking-[0.14em] uppercase"
        >
          Cuentas conectadas
        </h3>
        {tiktok ? (
          <div className="border-border inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm">
            <span className="font-semibold">TikTok</span>
            <span>@{tiktok.username}</span>
            <span className="text-muted-foreground">
              · {formatCompactNumber(tiktok.followerCount)} seguidores
            </span>
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">Aún no conecta su TikTok.</p>
        )}
      </section>

      <section aria-labelledby="pp-niches">
        <h3
          id="pp-niches"
          className="text-muted-foreground mb-2 font-mono text-[11px] tracking-[0.14em] uppercase"
        >
          Temas
        </h3>
        {p.niches.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5">
            {p.niches.map((n) => (
              <li key={n} className="bg-muted rounded-full px-2.5 py-1 text-xs">
                {n}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground text-sm">Aún sin temas declarados.</p>
        )}
      </section>
    </div>
  );
}
