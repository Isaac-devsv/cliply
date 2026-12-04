import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Revisa tu correo" };

export default function VerificarPage() {
  const isDev = process.env.NODE_ENV !== "production";
  return (
    <Card className="w-full max-w-md text-center">
      <CardHeader className="items-center">
        <div className="bg-accent text-accent-foreground mx-auto mb-2 grid size-14 place-items-center rounded-2xl">
          <MailCheck className="size-7" aria-hidden="true" />
        </div>
        <CardTitle className="font-heading text-2xl">Revisa tu correo</CardTitle>
      </CardHeader>
      <CardContent className="text-muted-foreground space-y-4 text-sm">
        <p>
          Te enviamos un enlace para entrar. Ábrelo desde este mismo dispositivo. Vence en 24 horas.
        </p>
        {isDev && (
          <p className="bg-muted rounded-lg px-3 py-2">
            En local, el correo llega a{" "}
            <a
              href="http://localhost:8025"
              className="text-foreground font-medium underline"
              target="_blank"
              rel="noreferrer"
            >
              Mailpit (localhost:8025)
            </a>
            .
          </p>
        )}
        <Link
          href="/ingresar"
          className="text-foreground inline-block font-medium underline underline-offset-2"
        >
          Usar otro correo
        </Link>
      </CardContent>
    </Card>
  );
}
