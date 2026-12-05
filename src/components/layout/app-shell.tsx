import Link from "next/link";
import type { Role, User } from "@prisma/client";
import { ArrowDownToLine, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { getBalancesByOwners } from "@/lib/ledger";
import { Logo } from "@/components/brand/logo";
import { ROLE_HOME, ROLE_LABELS } from "@/lib/auth/roles";
import { formatUSD } from "@/lib/money";
import { unreadAnnouncementsCount } from "@/server/announcements/service";
import { unreadMessagesCount } from "@/server/messages/service";
import { unreadCommunityCount } from "@/server/community/service";
import { unreadTicketCount } from "@/server/support/service";
import { getWallet } from "@/server/payouts/service";
import { AccountMenu } from "./account-menu";
import { BottomNav, SideNav } from "./app-nav";
import { MONEY_HREF, NAV } from "./nav-config";

/**
 * Layout de los paneles. Escritorio: barra lateral fija con navegación, saldo (cliperos)
 * y menú de cuenta al pie. Celular: barra superior con el avatar y navegación inferior.
 */
export async function AppShell({
  user,
  role,
  children,
}: {
  user: User;
  role: Role;
  children: React.ReactNode;
}) {
  const items = NAV[role];
  const canAddRole = !(user.roles.includes("ADVERTISER") && user.roles.includes("CLIPPER"));
  const wallet = role === "CLIPPER" ? await getWallet(user.id) : null;
  const budgetCents = role === "ADVERTISER" ? await availableBudget(user.id) : null;
  const base = role === "ADVERTISER" ? "/anunciante" : role === "ADMIN" ? "/admin" : "/clipero";
  const [unread, unreadNews, unreadCommunity, unreadTickets] = await Promise.all([
    role === "ADMIN" ? 0 : unreadMessagesCount(user.id, role),
    role === "ADMIN" ? 0 : unreadAnnouncementsCount(user, role),
    // El admin modera todos los canales: no se le muestra contador de comunidad.
    role === "ADMIN" ? 0 : unreadCommunityCount(user.id, role),
    unreadTicketCount({ id: user.id, isStaff: role === "ADMIN" }),
  ]);
  const badges = {
    [`${base}/mensajes`]: unread,
    [`${base}/anuncios`]: unreadNews,
    [`${base}/comunidad`]: unreadCommunity,
    [`${base}/soporte`]: unreadTickets,
  };
  const menu = {
    name: user.name,
    email: user.email,
    image: user.image,
    roles: user.roles,
    activeRole: role,
    moneyHref: MONEY_HREF[role],
    canAddRole,
  };

  return (
    <div className="bg-background min-h-dvh">
      <a
        href="#contenido"
        className="focus:bg-primary focus:text-primary-foreground sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:px-3 focus:py-2"
      >
        Saltar al contenido
      </a>

      {/* Barra lateral (escritorio) */}
      <aside className="border-sidebar-border bg-sidebar text-sidebar-foreground fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r md:flex">
        <div className="flex h-16 items-center justify-between gap-2 px-4">
          <Logo href={ROLE_HOME[role]} className="text-lg" glow />
          <span className="border-border text-muted-foreground rounded-full border px-2.5 py-0.5 font-mono text-[10px] tracking-[0.14em] uppercase">
            {ROLE_LABELS[role]}
          </span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
          <SideNav items={items} badges={badges} />
        </div>
        <div className="space-y-3 p-3">
          {wallet && (
            <div className="border-border bg-card rounded-2xl border p-3.5 shadow-sm">
              <p className="text-muted-foreground flex items-center justify-between text-xs">
                Disponible
                <span className="bg-success size-1.5 rounded-full" aria-hidden="true" />
              </p>
              <p className="font-heading mt-0.5 text-2xl font-semibold tracking-[-0.03em] tabular-nums">
                {formatUSD(wallet.availableCents)}
              </p>
              <Link
                href="/clipero/billetera#retirar"
                className="bg-brand text-brand-foreground glow-brand mt-3 flex h-9 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors hover:bg-[color-mix(in_oklch,var(--brand),white_12%)]"
              >
                <ArrowDownToLine className="size-4" aria-hidden="true" /> Retirar
              </Link>
            </div>
          )}
          {budgetCents !== null && (
            <div className="border-border bg-card rounded-2xl border p-3.5 shadow-sm">
              <p className="text-muted-foreground flex items-center justify-between text-xs">
                Presupuesto disponible
                <span className="bg-success size-1.5 rounded-full" aria-hidden="true" />
              </p>
              <p className="font-heading mt-0.5 text-2xl font-semibold tracking-[-0.03em] tabular-nums">
                {formatUSD(budgetCents)}
              </p>
              <p className="text-muted-foreground text-[11px]">
                En garantía en tus campañas activas
              </p>
              <Link
                href="/anunciante/campanas/nueva"
                className="bg-brand text-brand-foreground glow-brand mt-3 flex h-9 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors hover:bg-[color-mix(in_oklch,var(--brand),white_12%)]"
              >
                <Plus className="size-4" aria-hidden="true" /> Nueva campaña
              </Link>
            </div>
          )}
          <AccountMenu {...menu} variant="sidebar" />
        </div>
      </aside>

      {/* Barra superior (celular) */}
      <header className="border-border/60 bg-background/90 sticky top-0 z-30 border-b backdrop-blur md:hidden">
        <div className="flex h-14 items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2">
            <Logo href={ROLE_HOME[role]} className="text-lg" />
            <span className="border-border text-muted-foreground rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tracking-wider uppercase">
              {ROLE_LABELS[role]}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {wallet && (
              <Link
                href="/clipero/billetera"
                className="bg-muted rounded-full px-3 py-1 text-xs font-semibold tabular-nums"
                aria-label={`Saldo disponible ${formatUSD(wallet.availableCents)}`}
              >
                {formatUSD(wallet.availableCents)}
              </Link>
            )}
            <AccountMenu {...menu} variant="compact" />
          </div>
        </div>
      </header>

      <div className="md:pl-64">
        <main
          id="contenido"
          className="mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6 md:pt-8 md:pb-12 lg:px-8"
        >
          {children}
        </main>
      </div>
      <BottomNav items={items} badges={badges} />
    </div>
  );
}

/** Saldo en garantía (escrow) de las campañas activas o pausadas del anunciante. */
async function availableBudget(advertiserId: string): Promise<number> {
  const campaigns = await db.campaign.findMany({
    where: { advertiserId, status: { in: ["ACTIVE", "PAUSED"] } },
    select: { id: true },
  });
  if (campaigns.length === 0) return 0;
  const balances = await getBalancesByOwners(
    "CAMPAIGN_ESCROW",
    campaigns.map((c) => c.id),
  );
  return campaigns.reduce((s, c) => s + (balances.get(c.id) ?? 0), 0);
}
