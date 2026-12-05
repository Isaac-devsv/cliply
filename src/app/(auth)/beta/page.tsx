import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegistrationForm } from "@/components/access/registration-form";
import { getCurrentUser } from "@/lib/auth/guards";
import { homeFor } from "@/lib/auth/roles";
import { betaMode } from "@/lib/env";

export const metadata: Metadata = {
  title: betaMode ? "Prueba la beta" : "Crea tu cuenta",
  description: "Únete a Cliply como clipero o anunciante.",
};

export default async function BetaPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.roles.length ? homeFor(user.roles) : "/onboarding");

  return (
    <div className="border-border bg-card w-full max-w-lg rounded-3xl border p-6 shadow-sm sm:p-8">
      <div className="mb-6 space-y-2 text-center">
        {betaMode && (
          <span className="bg-brand text-brand-foreground inline-block rounded-full px-3 py-1 text-xs font-semibold">
            Beta privada · El Salvador
          </span>
        )}
        <h1 className="font-heading text-3xl font-bold">
          {betaMode ? "Prueba la beta" : "Crea tu cuenta"}
        </h1>
        {betaMode && (
          <p className="text-muted-foreground text-sm">
            Estamos admitiendo a los primeros cliperos y anunciantes. Cuéntanos de ti: revisamos
            cada solicitud y te escribimos cuando te admitamos.
          </p>
        )}
      </div>
      <RegistrationForm betaMode={betaMode} />
    </div>
  );
}
