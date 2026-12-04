import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Sin permiso" };

export default function SinPermisoPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-4 text-center">
      <ShieldAlert className="text-muted-foreground mb-4 size-12" aria-hidden="true" />
      <h1 className="text-2xl font-bold">No tienes acceso a esta sección</h1>
      <p className="text-muted-foreground mt-2">
        Tu cuenta no tiene el rol necesario. Si quieres usar Cliply de otra forma, agrega un rol.
      </p>
      <div className="mt-6 flex gap-2">
        <Button asChild className="h-11 px-5">
          <Link href="/continuar">Ir a mi panel</Link>
        </Button>
        <Button asChild variant="outline" className="h-11 px-5">
          <Link href="/onboarding">Agregar rol</Link>
        </Button>
      </div>
    </main>
  );
}
