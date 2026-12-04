"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Vista de error amable. Nunca muestra detalles técnicos: solo un código de referencia. */
export function ErrorView({
  error,
  reset,
  homeHref = "/",
}: {
  error: Error & { digest?: string };
  reset: () => void;
  homeHref?: string;
}) {
  useEffect(() => {
    console.error("[ui]", error.digest ?? error.name);
  }, [error]);
  return (
    <div
      role="alert"
      className="mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center"
    >
      <div className="bg-destructive/10 text-destructive mb-4 grid size-12 place-items-center rounded-xl">
        <TriangleAlert className="size-6" aria-hidden="true" />
      </div>
      <h1 className="text-xl font-semibold">Algo salió mal</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        No pudimos cargar esta sección. Tu dinero y tus datos están a salvo; intenta de nuevo en un
        momento.
      </p>
      {error.digest && (
        <p className="text-muted-foreground mt-2 font-mono text-xs">Referencia: {error.digest}</p>
      )}
      <div className="mt-6 flex gap-2">
        <Button onClick={reset}>
          <RotateCcw /> Reintentar
        </Button>
        <Button asChild variant="outline">
          <Link href={homeHref}>Ir al inicio</Link>
        </Button>
      </div>
    </div>
  );
}
