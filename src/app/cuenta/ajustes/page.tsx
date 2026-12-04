import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { CreditCard, Link2, Palette, ShieldCheck, UserRound } from "lucide-react";
import { TikTokCard } from "@/components/clipper/tiktok-card";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/guards";
import { formatDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatNumber } from "@/lib/money";
import { PAYOUT_METHOD_LABELS, maskPayoutDetails } from "@/lib/payouts/schema";
import { THEME_COOKIE, parseTheme } from "@/lib/theme";
import { getTikTokClient } from "@/lib/tiktok";
import { getPayoutDetails } from "@/server/payouts/service";
import { ThemeSwitch } from "./theme-switch";

export const metadata: Metadata = { title: "Ajustes" };
export const dynamic = "force-dynamic";

const SECTIONS = [
  { id: "cuenta", label: "Cuenta", icon: UserRound },
  { id: "cuentas-enlazadas", label: "Cuentas enlazadas", icon: Link2 },
  { id: "pagos", label: "Datos de pago", icon: CreditCard },
  { id: "preferencias", label: "Preferencias", icon: Palette },
  { id: "privacidad", label: "Privacidad", icon: ShieldCheck },
];

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="border-border bg-card scroll-mt-24 rounded-2xl border p-5"
    >
      <h2 id={`${id}-title`} className="mb-4 font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Item({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="border-border rounded-xl border p-3">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className={mono ? "mt-0.5 truncate font-mono text-sm" : "mt-0.5 truncate text-sm"}>
        {value}
      </dd>
    </div>
  );
}

export default async function AjustesPage() {
  const user = await requireUser("/cuenta/ajustes");
  const isClipper = user.roles.includes("CLIPPER");
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  const [tiktok, loginAccounts, payout, profile] = await Promise.all([
    isClipper
      ? db.socialAccount.findFirst({
          where: { clipperId: user.id, platform: "TIKTOK", status: { in: ["ACTIVE", "EXPIRED"] } },
          orderBy: { connectedAt: "desc" },
        })
      : null,
    db.account.findMany({ where: { userId: user.id }, select: { provider: true } }),
    isClipper ? getPayoutDetails(user.id) : null,
    isClipper ? db.clipperProfile.findUnique({ where: { userId: user.id } }) : null,
  ]);
  const hasGoogle = loginAccounts.some((a) => a.provider === "google");

  return (
    <div>
      <PageHeader
        title="Ajustes"
        description="Configura tu cuenta, tus cuentas enlazadas, tus pagos y tus preferencias."
      />
      <div className="grid gap-6 lg:grid-cols-[13rem_1fr]">
        <nav aria-label="Secciones de ajustes" className="lg:sticky lg:top-8 lg:self-start">
          <ul className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {SECTIONS.filter((s) => isClipper || s.id !== "pagos").map((s) => (
              <li key={s.id}>
                <a
                  href={s.id === "privacidad" ? "/cuenta/privacidad" : `#${s.id}`}
                  className="text-muted-foreground hover:bg-muted hover:text-foreground flex items-center gap-2 rounded-lg px-3 py-2 text-sm whitespace-nowrap"
                >
                  <s.icon className="size-4" aria-hidden="true" />
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-6">
          <Section id="cuenta" title="Datos de la cuenta">
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Item label="Correo" value={user.email} mono />
              <Item label="Tu ID" value={user.publicCode} mono />
              <Item label="Miembro desde" value={formatDate(user.createdAt)} />
              <Item label="País" value={user.country === "SV" ? "El Salvador" : user.country} />
              <Item
                label="Acceso"
                value={hasGoogle ? "Google y enlace por correo" : "Enlace mágico por correo"}
              />
              {profile && (
                <Item
                  label="Nivel de clipero"
                  value={
                    profile.level === "BRONZE"
                      ? "Bronce"
                      : profile.level === "SILVER"
                        ? "Plata"
                        : "Oro"
                  }
                />
              )}
            </dl>
            <p className="text-muted-foreground mt-4 text-xs">
              Cliply no usa contraseñas: entras con un enlace de un solo uso enviado a tu correo
              {hasGoogle ? " o con Google" : ""}. Para cambiar el correo escríbenos a soporte desde
              el correo actual.
            </p>
            <Button asChild variant="outline" className="mt-4">
              <Link href="/cuenta/perfil">Editar nombre y bio</Link>
            </Button>
          </Section>

          <Section id="cuentas-enlazadas" title="Cuentas enlazadas">
            {isClipper ? (
              <TikTokCard
                mode={getTikTokClient().mode}
                account={
                  tiktok
                    ? {
                        username: tiktok.username,
                        followers: formatNumber(tiktok.followerCount),
                        connectedAt: formatDate(tiktok.connectedAt),
                        isMock: tiktok.isMock,
                        expired: tiktok.status === "EXPIRED",
                      }
                    : null
                }
              />
            ) : (
              <p className="text-muted-foreground text-sm">
                Las cuentas de TikTok se enlazan desde el modo clipero. Puedes agregarlo desde el
                menú de tu cuenta → <em>Agregar cuenta</em>.
              </p>
            )}
          </Section>

          {isClipper && (
            <Section id="pagos" title="Datos de pago">
              {payout ? (
                <p className="text-sm">
                  <span className="text-muted-foreground">
                    {PAYOUT_METHOD_LABELS[payout.method]}:{" "}
                  </span>
                  {maskPayoutDetails(payout)}
                </p>
              ) : (
                <p className="text-muted-foreground text-sm">
                  Aún no agregas dónde recibir tus pagos.
                </p>
              )}
              <Button asChild variant="outline" className="mt-4">
                <Link href="/clipero/billetera#metodo">
                  {payout ? "Cambiar" : "Agregar"} datos de pago
                </Link>
              </Button>
            </Section>
          )}

          <Section id="preferencias" title="Preferencias">
            <ThemeSwitch initial={theme} />
            <p className="text-muted-foreground mt-3 text-xs">
              Idioma: español (El Salvador). Moneda: dólares (USD). Horario: America/El_Salvador.
            </p>
          </Section>
        </div>
      </div>
    </div>
  );
}
