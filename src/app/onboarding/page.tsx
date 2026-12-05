import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { RegistrationForm } from "@/components/access/registration-form";
import { Logo } from "@/components/brand/logo";
import { requireUser } from "@/lib/auth/guards";
import { homeFor } from "@/lib/auth/roles";
import { db } from "@/lib/db";
import { betaMode } from "@/lib/env";

export const metadata: Metadata = { title: "Agregar cuenta" };

/**
 * Agregar un rol a una cuenta existente (o completar el registro con la plataforma abierta).
 * En beta, el rol nuevo queda como solicitud que revisa el admin.
 */
export default async function OnboardingPage() {
  const user = await requireUser("/onboarding");
  const roles = user.roles.filter((r) => r !== "ADMIN");
  if (roles.includes("ADVERTISER") && roles.includes("CLIPPER")) redirect("/continuar");

  const pending = await db.accessRequest.findMany({
    where: { email: user.email, status: "PENDING" },
    select: { role: true },
  });

  return (
    <div className="bg-secondary/40 min-h-dvh">
      <header className="mx-auto flex h-16 max-w-lg items-center justify-between px-4">
        <Logo />
        {roles.length > 0 && (
          <Link
            href={homeFor(user.roles)}
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> Volver
          </Link>
        )}
      </header>
      <main className="mx-auto max-w-lg px-4 pt-2 pb-16">
        <div className="border-border bg-card rounded-3xl border p-6 shadow-sm sm:p-8">
          <h1 className="font-heading mb-2 text-center text-3xl font-bold">
            {roles.length ? "Agrega otra cuenta" : "Crea tu cuenta"}
          </h1>
          <p className="text-muted-foreground mb-6 text-center text-sm">
            {roles.length
              ? "Usa Cliply como clipero y como anunciante con el mismo correo."
              : "Cuéntanos cómo vas a usar Cliply."}
            {betaMode && " Durante la beta, cada cuenta nueva la revisa nuestro equipo."}
          </p>
          {pending.length > 0 && (
            <p className="border-warning/50 bg-warning/10 mb-6 rounded-xl border p-3 text-sm">
              Tienes una solicitud en revisión (
              {pending.map((p) => (p.role === "ADVERTISER" ? "anunciante" : "clipero")).join(", ")}
              ). Te escribiremos cuando la revisemos.
            </p>
          )}
          <RegistrationForm
            accountEmail={user.email}
            defaultName={user.name ?? ""}
            existingRoles={roles}
            betaMode={betaMode}
          />
        </div>
      </main>
    </div>
  );
}
