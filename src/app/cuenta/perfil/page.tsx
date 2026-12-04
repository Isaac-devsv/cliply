import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, CalendarDays, Hash } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { initials } from "@/lib/account/initials";
import { requireUser } from "@/lib/auth/guards";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { formatDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatNumber, formatUSD } from "@/lib/money";
import { getClipperStats } from "@/server/stats/service";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Perfil" };
export const dynamic = "force-dynamic";

export default async function PerfilPage() {
  const user = await requireUser("/cuenta/perfil");
  const isClipper = user.roles.includes("CLIPPER");
  const isAdvertiser = user.roles.includes("ADVERTISER");

  const [tiktok, clipper, advertiserProfile, campaignCount, spent] = await Promise.all([
    isClipper
      ? db.socialAccount.findFirst({
          where: { clipperId: user.id, platform: "TIKTOK", status: "ACTIVE" },
          orderBy: { connectedAt: "desc" },
        })
      : null,
    isClipper ? getClipperStats(user.id) : null,
    isAdvertiser ? db.advertiserProfile.findUnique({ where: { userId: user.id } }) : null,
    isAdvertiser ? db.campaign.count({ where: { advertiserId: user.id } }) : 0,
    isAdvertiser
      ? db.earning.aggregate({
          where: { status: { not: "VOIDED" }, submission: { campaign: { advertiserId: user.id } } },
          _sum: { grossCents: true, verifiedViews: true },
        })
      : null,
  ]);

  const stats: { label: string; value: string }[] = [];
  if (clipper) {
    stats.push(
      { label: "Vistas verificadas", value: formatNumber(clipper.verifiedViews) },
      { label: "Clips aprobados", value: formatNumber(clipper.approvedClips) },
      { label: "Ganado de por vida", value: formatUSD(clipper.lifetimeEarnedCents) },
      { label: "Campañas", value: formatNumber(clipper.campaigns) },
    );
  }
  if (isAdvertiser) {
    stats.push(
      { label: "Campañas creadas", value: formatNumber(campaignCount) },
      { label: "Vistas pagadas", value: formatNumber(spent?._sum.verifiedViews ?? 0) },
      { label: "Invertido", value: formatUSD(spent?._sum.grossCents ?? 0) },
    );
  }

  const display = user.name?.trim() || user.email.split("@")[0];

  return (
    <div className="space-y-6">
      <PageHeader title="Perfil" description="Así te ven los demás en Cliply." />

      <Card>
        <CardContent className="flex flex-col gap-5 pt-6 sm:flex-row sm:items-center">
          <span
            aria-hidden="true"
            className="bg-brand text-brand-foreground font-heading grid size-20 shrink-0 place-items-center rounded-2xl text-2xl font-bold"
          >
            {initials(user.name, user.email)}
          </span>
          <div className="min-w-0 flex-1 space-y-2">
            <div>
              <h2 className="font-heading truncate text-2xl font-bold">{display}</h2>
              {tiktok && (
                <a
                  href={`https://www.tiktok.com/@${tiktok.username}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm underline-offset-4 hover:underline"
                >
                  <BadgeCheck className="text-success size-4" aria-hidden="true" />@
                  {tiktok.username}
                  <span className="sr-only">(verificado con TikTok, abre en otra pestaña)</span>
                </a>
              )}
              {advertiserProfile && (
                <p className="text-muted-foreground text-sm">{advertiserProfile.companyName}</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              {user.roles.map((r) => (
                <span
                  key={r}
                  className="bg-accent text-accent-foreground rounded-full px-2.5 py-1 font-medium"
                >
                  {ROLE_LABELS[r]}
                </span>
              ))}
              <span className="border-border text-muted-foreground inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono">
                <Hash className="size-3" aria-hidden="true" />
                {user.publicCode}
              </span>
              <span className="border-border text-muted-foreground inline-flex items-center gap-1 rounded-full border px-2.5 py-1">
                <CalendarDays className="size-3" aria-hidden="true" />
                Desde {formatDate(user.createdAt)}
              </span>
            </div>
            {user.bio && <p className="text-sm whitespace-pre-line">{user.bio}</p>}
          </div>
        </CardContent>
      </Card>

      {stats.length > 0 && (
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="border-border bg-card rounded-2xl border p-4">
              <dt className="text-muted-foreground text-xs">{s.label}</dt>
              <dd className="font-heading mt-1 text-2xl font-semibold tabular-nums">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <Card>
          <CardHeader>
            <CardTitle>Editar perfil</CardTitle>
          </CardHeader>
          <CardContent>
            <ProfileForm name={user.name ?? ""} bio={user.bio ?? ""} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Cuenta</CardTitle>
          </CardHeader>
          <CardContent className="text-muted-foreground space-y-3 text-sm">
            <p>
              Tu correo y tus datos de pago nunca se muestran a otros usuarios. En el ranking solo
              aparece tu @ de TikTok y tu código.
            </p>
            <p className="flex flex-col gap-1">
              <Link href="/cuenta/ajustes" className="text-foreground underline underline-offset-4">
                Ir a ajustes
              </Link>
              <Link
                href="/cuenta/privacidad"
                className="text-foreground underline underline-offset-4"
              >
                Ir a privacidad
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
