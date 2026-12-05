import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardCheck, Inbox, Mail } from "lucide-react";
import { z } from "zod";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { ADVERTISER_TYPES, countryName, requiresManualReview } from "@/lib/access/options";
import { requireRole } from "@/lib/auth/guards";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { formatDate, formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { betaMode } from "@/lib/env";
import { cn } from "@/lib/utils";
import { RequestReview } from "./request-review";

export const metadata: Metadata = { title: "Solicitudes" };
export const dynamic = "force-dynamic";

const TABS = [
  { value: "PENDING", label: "Pendientes" },
  { value: "APPROVED", label: "Admitidas" },
  { value: "REJECTED", label: "Rechazadas" },
] as const;

const filtersSchema = z.object({
  estado: z.enum(["PENDING", "APPROVED", "REJECTED"]).catch("PENDING"),
});

function age(birth: Date | null) {
  if (!birth) return null;
  const now = new Date();
  let a = now.getUTCFullYear() - birth.getUTCFullYear();
  const m = now.getUTCMonth() - birth.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < birth.getUTCDate())) a -= 1;
  return a;
}

function socialsList(socials: unknown, tiktok: string | null) {
  const out: [string, string][] = [];
  if (tiktok) out.push(["TikTok", tiktok]);
  if (socials && typeof socials === "object") {
    for (const [k, v] of Object.entries(socials as Record<string, unknown>)) {
      if (typeof v === "string" && v) out.push([k[0]!.toUpperCase() + k.slice(1), v]);
    }
  }
  return out;
}

export default async function SolicitudesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRole("ADMIN");
  const raw = await searchParams;
  const { estado } = filtersSchema.parse({ estado: raw.estado });
  const [requests, counts] = await Promise.all([
    db.accessRequest.findMany({
      where: { status: estado },
      orderBy: estado === "PENDING" ? { createdAt: "asc" } : { reviewedAt: "desc" },
      take: 200,
      include: { reviewedBy: { select: { email: true } } },
    }),
    db.accessRequest.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const count = (s: string) => counts.find((c) => c.status === s)?._count._all ?? 0;

  return (
    <>
      <PageHeader
        title="Solicitudes de acceso"
        description={
          betaMode
            ? "Beta privada: cada clipero y anunciante entra solo cuando lo admites. Contáctalos por correo antes o después de admitirlos."
            : "Registro abierto: aquí llegan solo los anunciantes de Gobierno y Campaña electoral/partido."
        }
      />
      <nav aria-label="Estado" className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={`/admin/solicitudes?estado=${t.value}`}
            aria-current={estado === t.value ? "page" : undefined}
            className={cn(
              "rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
              estado === t.value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border hover:border-foreground/40",
            )}
          >
            {t.label} <span className="tabular-nums opacity-70">{count(t.value)}</span>
          </Link>
        ))}
      </nav>

      {requests.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={estado === "PENDING" ? "No hay solicitudes pendientes" : "Nada por aquí"}
          description="Las solicitudes nuevas de /beta aparecen aquí."
        />
      ) : (
        <ul className="space-y-3">
          {requests.map((r) => {
            const type = ADVERTISER_TYPES.find((t) => t.value === r.vertical);
            const sensitive = requiresManualReview(r.vertical);
            const years = age(r.birthDate);
            const socials = socialsList(r.socials, r.tiktokHandle);
            return (
              <li key={r.id} className="border-border bg-card rounded-2xl border p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="bg-muted rounded-md px-2 py-0.5 text-xs font-semibold">
                        {ROLE_LABELS[r.role]}
                      </span>
                      {type && (
                        <span className="border-border rounded-md border px-2 py-0.5 text-xs">
                          {type.label}
                        </span>
                      )}
                      {sensitive && (
                        <span className="border-warning/60 bg-warning/15 inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold">
                          <ClipboardCheck className="size-3" aria-hidden="true" /> Revisión
                          reforzada
                        </span>
                      )}
                    </div>
                    <p className="text-lg font-semibold">
                      {r.name}
                      {r.companyName && (
                        <span className="text-muted-foreground font-normal">
                          {" "}
                          · {r.companyName}
                        </span>
                      )}
                    </p>
                    <a
                      href={`mailto:${r.email}`}
                      className="inline-flex items-center gap-1.5 text-sm underline underline-offset-4"
                    >
                      <Mail className="size-3.5" aria-hidden="true" /> {r.email}
                    </a>
                    <dl className="grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
                      {r.sector && (
                        <div>
                          <dt className="text-muted-foreground inline">Sector: </dt>
                          <dd className="inline">{r.sector}</dd>
                        </div>
                      )}
                      {years !== null && (
                        <div>
                          <dt className="text-muted-foreground inline">Edad: </dt>
                          <dd className="inline">{years} años</dd>
                        </div>
                      )}
                      {r.birthCountry && (
                        <div>
                          <dt className="text-muted-foreground inline">País: </dt>
                          <dd className="inline">{countryName(r.birthCountry)}</dd>
                        </div>
                      )}
                      <div>
                        <dt className="text-muted-foreground inline">Enviada: </dt>
                        <dd className="inline">{formatDateTime(r.createdAt)}</dd>
                      </div>
                    </dl>
                    {r.niches.length > 0 && (
                      <ul className="flex flex-wrap gap-1.5" aria-label="Temas">
                        {r.niches.map((n) => (
                          <li key={n} className="bg-muted rounded-full px-2.5 py-0.5 text-xs">
                            {n}
                          </li>
                        ))}
                      </ul>
                    )}
                    {socials.length > 0 && (
                      <p className="text-sm">
                        {socials.map(([k, v]) => (
                          <span key={k} className="mr-3 inline-block">
                            <span className="text-muted-foreground">{k}:</span> @{v}
                          </span>
                        ))}
                      </p>
                    )}
                    {r.pitch && <p className="text-sm italic">“{r.pitch}”</p>}
                    {r.status !== "PENDING" && (
                      <p className="text-muted-foreground text-xs">
                        {r.status === "APPROVED" ? "Admitida" : "Rechazada"}{" "}
                        {r.reviewedAt ? `el ${formatDate(r.reviewedAt)}` : ""}
                        {r.reviewedBy ? ` por ${r.reviewedBy.email}` : " automáticamente"}
                        {r.reviewNote ? ` · ${r.reviewNote}` : ""}
                      </p>
                    )}
                  </div>
                  {r.status === "PENDING" && (
                    <div className="shrink-0 lg:w-80">
                      {sensitive && (
                        <p className="text-muted-foreground mb-3 text-xs">
                          Pide documentos que acrediten la entidad y la autorización de la persona.
                          {r.vertical === "POLITICAL" &&
                            " Recuerda: TikTok no permite contenido político pagado; sus campañas pasan por revisión humana en cada clip."}
                        </p>
                      )}
                      <RequestReview requestId={r.id} sensitive={sensitive} />
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
