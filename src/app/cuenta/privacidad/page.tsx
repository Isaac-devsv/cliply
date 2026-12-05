import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/guards";
import { DeletionForm, PreferenceSwitch, RankingSwitch } from "./privacy-forms";

export const metadata: Metadata = { title: "Privacidad" };
export const dynamic = "force-dynamic";

function Section({
  title,
  id,
  children,
}: {
  title: string;
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="border-border bg-card rounded-2xl border p-5">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default async function PrivacidadPage() {
  const user = await requireUser("/cuenta/privacidad");
  const isClipper = user.roles.includes("CLIPPER");
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Privacidad"
        description="Qué datos guardamos, quién los ve y cómo controlarlos."
      />

      {isClipper && (
        <Section title="Visibilidad">
          <RankingSwitch initial={user.showInRanking} />
        </Section>
      )}

      {isClipper && (
        <Section id="correos" title="Correos">
          <PreferenceSwitch
            field="campaignEmails"
            initial={user.campaignEmails}
            label="Avisarme por correo de cada campaña nueva"
            hint="Te escribimos cuando se publica una campaña en Cliply. Nunca vendemos ni compartimos tu correo."
          />
        </Section>
      )}

      <Section title="Tus datos de TikTok">
        <ul className="text-muted-foreground list-disc space-y-1.5 pl-5 text-sm">
          <li>
            Usamos solo el login oficial de TikTok, con permisos de <strong>lectura</strong>: tu
            perfil básico y la lista de tus videos públicos con sus vistas.
          </li>
          <li>Nunca publicamos, comentamos ni borramos nada en tu cuenta.</li>
          <li>
            Los tokens de acceso se guardan cifrados (AES-256-GCM) y puedes desconectar tu cuenta
            cuando quieras desde{" "}
            <Link
              href="/cuenta/ajustes#cuentas-enlazadas"
              className="text-foreground underline underline-offset-4"
            >
              Ajustes
            </Link>
            .
          </li>
          <li>
            Más detalle en{" "}
            <Link
              href="/legal/datos-tiktok"
              className="text-foreground underline underline-offset-4"
            >
              Cómo usamos los datos de TikTok
            </Link>{" "}
            y la{" "}
            <Link href="/legal/privacidad" className="text-foreground underline underline-offset-4">
              Política de privacidad
            </Link>
            .
          </li>
        </ul>
      </Section>

      <Section title="Descargar tus datos">
        <p className="text-muted-foreground mb-4 text-sm">
          Un archivo JSON con tu cuenta, campañas, clips, ganancias y retiros. Los datos de pago van
          enmascarados.
        </p>
        <Button asChild variant="outline">
          <a href="/api/cuenta/exportar" download>
            <Download /> Descargar mis datos
          </a>
        </Button>
      </Section>

      <Section title="Eliminar tu cuenta">
        <p className="text-muted-foreground mb-4 text-sm">
          Desconectamos tus cuentas y anonimizamos tu perfil en un plazo de 30 días. Por ley debemos
          conservar los registros contables (depósitos, ganancias y retiros) de forma anónima. Si
          tienes saldo disponible, retíralo antes.
        </p>
        <DeletionForm />
      </Section>
    </div>
  );
}
