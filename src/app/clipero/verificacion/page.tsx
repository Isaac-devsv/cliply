import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock, Lock, ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/guards";
import { formatDateTime } from "@/lib/dates";
import { ID_DOC_LABELS } from "@/lib/identity/schema";
import { getIdentity } from "@/server/identity/service";
import { IdentityForm } from "./identity-form";

export const metadata: Metadata = { title: "Verificación de identidad" };
export const dynamic = "force-dynamic";

export default async function VerificacionPage() {
  const user = await requireRole("CLIPPER");
  const identity = await getIdentity(user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Verifica tu identidad"
        description="Lo pedimos una sola vez, antes de tu primer retiro, para que el dinero llegue a la persona correcta y evitar fraudes."
      />

      {identity?.status === "APPROVED" && (
        <section className="border-brand/40 bg-brand/10 flex items-start gap-3 rounded-2xl border p-5">
          <CheckCircle2 className="text-brand mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div className="space-y-1 text-sm">
            <p className="font-semibold">Tu identidad está verificada</p>
            <p className="text-muted-foreground">
              {identity.fullName} · {ID_DOC_LABELS[identity.docType]} terminado en{" "}
              {identity.docLast4}
              {identity.reviewedAt ? ` · aprobada el ${formatDateTime(identity.reviewedAt)}` : ""}
            </p>
            <Button asChild variant="brand" className="mt-2 h-9">
              <Link href="/clipero/billetera">Ir a mi dinero</Link>
            </Button>
          </div>
        </section>
      )}

      {identity?.status === "PENDING" && (
        <section className="border-warning/50 bg-warning/10 flex items-start gap-3 rounded-2xl border p-5">
          <Clock className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div className="space-y-1 text-sm">
            <p className="font-semibold">Estamos revisando tus datos</p>
            <p className="text-muted-foreground">
              Te avisaremos aquí cuando esté lista; mientras tanto puedes seguir enviando clips y
              acumulando ganancias.
            </p>
            <p className="text-muted-foreground text-xs">
              Enviada el {formatDateTime(identity.submittedAt)}
            </p>
          </div>
        </section>
      )}

      {identity?.status === "REJECTED" && (
        <section className="border-destructive/50 bg-destructive/10 flex items-start gap-3 rounded-2xl border p-5">
          <ShieldAlert className="text-destructive mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div className="space-y-1 text-sm">
            <p className="font-semibold">No pudimos aprobar tu verificación</p>
            {identity.rejectionReason && (
              <p>
                <span className="text-muted-foreground">Motivo:</span> {identity.rejectionReason}
              </p>
            )}
            <p className="text-muted-foreground">Corrige lo indicado y envíala de nuevo abajo.</p>
          </div>
        </section>
      )}

      {(!identity || identity.status === "REJECTED") && (
        <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
          <section
            className="border-border bg-card rounded-2xl border p-5"
            aria-label="Formulario de verificación"
          >
            <IdentityForm defaultName={identity?.fullName ?? user.name ?? ""} />
          </section>
          <aside className="border-border bg-card h-fit space-y-3 rounded-2xl border p-5 text-sm">
            <p className="flex items-center gap-2 font-semibold">
              <Lock className="text-brand size-4" aria-hidden="true" /> Tus datos, protegidos
            </p>
            <ul className="text-muted-foreground list-disc space-y-2 pl-4">
              <li>Las fotos y el número de documento se guardan cifrados.</li>
              <li>
                Solo el equipo de revisión de Cliply puede verlos, nunca los anunciantes ni otros
                cliperos.
              </li>
              <li>
                Debes ser mayor de 18 años y el nombre debe coincidir con el titular de tu cuenta de
                pago.
              </li>
            </ul>
          </aside>
        </div>
      )}
    </div>
  );
}
