/* eslint-disable @next/next/no-img-element -- imágenes privadas servidas por /api/archivos */
import type { Metadata } from "next";
import { IdCard } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/guards";
import { decrypt } from "@/lib/crypto";
import { APP_LOCALE, formatDateTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { ID_DOC_LABELS, IDENTITY_STATUS_LABELS } from "@/lib/identity/schema";
import { IdentityReview } from "./identity-review";

export const metadata: Metadata = { title: "Verificaciones" };
export const dynamic = "force-dynamic";

/** birthDate es solo fecha (00:00 UTC): se formatea en UTC para no correrse un día. */
const birthFmt = new Intl.DateTimeFormat(APP_LOCALE, { timeZone: "UTC", dateStyle: "medium" });

function docNumber(enc: string) {
  try {
    return decrypt(enc);
  } catch {
    return "—";
  }
}

function Photo({ k, label }: { k: string; label: string }) {
  return (
    <a
      href={`/api/archivos/${k}`}
      target="_blank"
      rel="noreferrer"
      className="border-border bg-muted block overflow-hidden rounded-xl border"
    >
      <img src={`/api/archivos/${k}`} alt={label} className="aspect-[4/3] w-full object-cover" />
      <span className="text-muted-foreground block px-2 py-1 text-xs">{label}</span>
    </a>
  );
}

export default async function VerificacionesPage() {
  await requireRole("ADMIN");
  const [pending, done] = await Promise.all([
    db.identityVerification.findMany({
      where: { status: "PENDING" },
      orderBy: { submittedAt: "asc" },
      include: { user: { select: { name: true, email: true, createdAt: true, roles: true } } },
    }),
    db.identityVerification.findMany({
      where: { status: { in: ["APPROVED", "REJECTED"] } },
      orderBy: { reviewedAt: "desc" },
      take: 20,
      include: { user: { select: { email: true } } },
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Verificaciones de identidad"
        description="Compara el nombre, la fecha de nacimiento y la selfie con el documento. Los cliperos la necesitan para retirar y los anunciantes para fondear campañas."
      />
      <h2 className="mb-3 text-lg font-semibold">Pendientes ({pending.length})</h2>
      {pending.length === 0 ? (
        <EmptyState
          icon={IdCard}
          title="Sin verificaciones pendientes"
          description="Cuando un clipero o anunciante envíe su documento aparecerá aquí."
        />
      ) : (
        <ul className="space-y-4">
          {pending.map((v) => (
            <li key={v.userId} className="border-border bg-card rounded-2xl border p-5">
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,20rem)_1fr]">
                <div className="space-y-3 text-sm">
                  <p className="text-muted-foreground text-xs">
                    Enviada {formatDateTime(v.submittedAt)}
                  </p>
                  <dl className="bg-muted/60 grid gap-2 rounded-xl p-3">
                    <div>
                      <dt className="text-muted-foreground text-xs">Nombre en el documento</dt>
                      <dd className="font-medium">{v.fullName}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs">{ID_DOC_LABELS[v.docType]}</dt>
                      <dd className="font-mono">{docNumber(v.docNumberEnc)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs">Nacimiento</dt>
                      <dd>{birthFmt.format(v.birthDate)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground text-xs">Cuenta</dt>
                      <dd>
                        {v.user.name ?? "Usuario"} · {v.user.email} ·{" "}
                        {v.user.roles.includes("ADVERTISER") ? "Anunciante" : "Clipero"}
                      </dd>
                    </div>
                  </dl>
                  <IdentityReview userId={v.userId} />
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Photo k={v.docFrontKey} label="Frente" />
                  {v.docBackKey && <Photo k={v.docBackKey} label="Reverso" />}
                  <Photo k={v.selfieKey} label="Selfie" />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {done.length > 0 && (
        <>
          <h2 className="mt-8 mb-3 text-lg font-semibold">Revisadas recientemente</h2>
          <ul className="border-border bg-card divide-border divide-y rounded-2xl border text-sm">
            {done.map((v) => (
              <li key={v.userId} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
                <span
                  className={
                    v.status === "APPROVED"
                      ? "bg-brand/15 text-brand rounded-full px-2.5 py-0.5 text-xs font-medium"
                      : "bg-destructive/15 text-destructive rounded-full px-2.5 py-0.5 text-xs font-medium"
                  }
                >
                  {IDENTITY_STATUS_LABELS[v.status]}
                </span>
                <span className="font-medium">{v.fullName}</span>
                <span className="text-muted-foreground">{v.user.email}</span>
                {v.rejectionReason && (
                  <span className="text-muted-foreground">· {v.rejectionReason}</span>
                )}
                <span className="text-muted-foreground ml-auto text-xs">
                  {v.reviewedAt ? formatDateTime(v.reviewedAt) : ""}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
