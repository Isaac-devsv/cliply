import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-4 text-center">
      <p className="font-heading text-6xl font-bold">404</p>
      <h1 className="mt-2 text-xl font-semibold">Esta página no existe</h1>
      <p className="text-muted-foreground mt-2">
        Puede que el enlace esté mal escrito o que la página se haya movido.
      </p>
      <Button asChild className="mt-6 h-11 px-5">
        <Link href="/">Volver al inicio</Link>
      </Button>
    </main>
  );
}
