import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/guards";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Bienvenido" };

export default async function OnboardingPage() {
  const user = await requireUser("/onboarding");
  const hasBoth = user.roles.includes("ADVERTISER") && user.roles.includes("CLIPPER");
  if (hasBoth) redirect("/continuar");

  const advertiser = await db.advertiserProfile.findUnique({ where: { userId: user.id } });
  const isNew = user.roles.length === 0;

  return (
    <div className="bg-secondary/40 min-h-dvh">
      <header className="mx-auto flex h-16 max-w-2xl items-center px-4">
        <Logo />
      </header>
      <main className="mx-auto max-w-2xl px-4 pt-4 pb-16">
        <h1 className="text-3xl font-bold">
          {isNew ? "¡Bienvenido a Cliply!" : "Agrega otro rol"}
        </h1>
        <p className="text-muted-foreground mt-2">
          {isNew
            ? "Cuéntanos cómo vas a usar Cliply. Puedes ser anunciante, clipero o las dos cosas."
            : "Puedes usar Cliply como anunciante y como clipero con la misma cuenta."}
        </p>
        <OnboardingForm
          defaultName={user.name ?? ""}
          existingRoles={user.roles.filter((r) => r !== "ADMIN")}
          defaultCompany={advertiser?.companyName ?? ""}
        />
      </main>
    </div>
  );
}
