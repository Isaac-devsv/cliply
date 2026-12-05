import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth/guards";
import { homeFor, safeCallbackUrl } from "@/lib/auth/roles";
import { betaMode, devLoginEnabled, googleEnabled } from "@/lib/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Ingresar" };

const ERRORS: Record<string, string> = {
  Verification: "El enlace ya se usó o venció. Pide uno nuevo.",
  OAuthAccountNotLinked: "Ese correo ya está registrado con otro método. Entra con tu correo.",
  AccessDenied: "No tienes acceso con esa cuenta.",
  Configuration: "Hay un problema de configuración del servidor. Intenta más tarde.",
  NotInBeta:
    "Ese correo todavía no está admitido en la beta. Solicita acceso y te escribiremos cuando te admitamos.",
};

export default async function IngresarPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string; registro?: string }>;
}) {
  const { callbackUrl, error, registro } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(safeCallbackUrl(callbackUrl, homeFor(user.roles)));

  const errorMessage = error
    ? (ERRORS[error] ?? "No pudimos iniciar tu sesión. Intenta de nuevo.")
    : null;

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-1">
        <CardTitle className="font-heading text-2xl">Entra a Cliply</CardTitle>
        <CardDescription>
          Te enviamos un enlace a tu correo. Sin contraseñas.
          {betaMode && " Durante la beta solo entran las cuentas admitidas."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {registro === "listo" && !errorMessage && (
          <p role="status" className="bg-success/10 rounded-lg px-3 py-2 text-sm">
            Tu cuenta está lista. Entra con tu correo.
          </p>
        )}
        {errorMessage && (
          <p
            role="alert"
            className="bg-destructive/10 text-destructive rounded-lg px-3 py-2 text-sm"
          >
            {errorMessage}
          </p>
        )}
        <LoginForm
          callbackUrl={safeCallbackUrl(callbackUrl, "")}
          googleEnabled={googleEnabled}
          devLoginEnabled={devLoginEnabled}
        />
        <p className="border-border text-muted-foreground border-t pt-4 text-center text-sm">
          {betaMode ? "¿Aún no tienes acceso?" : "¿No tienes cuenta?"}{" "}
          <Link href="/beta" className="text-primary font-semibold">
            {betaMode ? "Solicita entrar a la beta" : "Regístrate"}
          </Link>
        </p>
        <p className="text-muted-foreground text-center text-xs">
          Al continuar aceptas los{" "}
          <Link href="/legal/terminos" className="underline underline-offset-2">
            Términos
          </Link>{" "}
          y la{" "}
          <Link href="/legal/privacidad" className="underline underline-offset-2">
            Política de privacidad
          </Link>
          .
        </p>
      </CardContent>
    </Card>
  );
}
