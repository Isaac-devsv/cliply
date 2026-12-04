"use client";

import { useActionState } from "react";
import { Loader2, Mail, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  devSignInAction,
  signInWithEmailAction,
  signInWithGoogleAction,
} from "@/server/actions/auth";
import { initialActionState } from "@/server/actions/types";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.97 10.97 0 0 0 12 1 11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"
      />
    </svg>
  );
}

const DEV_ACCOUNTS = [
  { email: "admin@cliply.local", label: "Admin" },
  { email: "anunciante@cliply.local", label: "Anunciante" },
  { email: "clipero@cliply.local", label: "Clipero" },
];

export function LoginForm({
  callbackUrl,
  googleEnabled,
  devLoginEnabled,
}: {
  callbackUrl: string;
  googleEnabled: boolean;
  devLoginEnabled: boolean;
}) {
  const [state, formAction, pending] = useActionState(signInWithEmailAction, initialActionState);
  const [devState, devAction, devPending] = useActionState(devSignInAction, initialActionState);
  const emailError = state.fieldErrors?.email?.[0];

  return (
    <div className="space-y-5">
      <form action={formAction} className="space-y-3" noValidate>
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <div className="space-y-2">
          <Label htmlFor="email">Correo electrónico</Label>
          <Input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="tu@correo.com"
            className="h-11 text-base"
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "email-error" : undefined}
            required
          />
          {emailError && (
            <p id="email-error" className="text-destructive text-sm">
              {emailError}
            </p>
          )}
        </div>
        {state.message && (
          <p role="alert" className="text-destructive text-sm">
            {state.message}
          </p>
        )}
        <Button type="submit" className="h-11 w-full text-base" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <Mail />}
          Enviarme el enlace
        </Button>
      </form>

      {googleEnabled && (
        <>
          <div className="text-muted-foreground flex items-center gap-3 text-xs">
            <Separator className="flex-1" /> o <Separator className="flex-1" />
          </div>
          <form action={signInWithGoogleAction}>
            <input type="hidden" name="callbackUrl" value={callbackUrl} />
            <Button type="submit" variant="outline" className="h-11 w-full text-base">
              <GoogleIcon /> Continuar con Google
            </Button>
          </form>
        </>
      )}

      {devLoginEnabled && (
        <div className="border-warning/60 bg-warning/5 rounded-xl border border-dashed p-4">
          <p className="mb-3 flex items-center gap-2 text-sm font-medium">
            <Wrench className="size-4" /> Login de desarrollo
          </p>
          <form action={devAction} className="space-y-3">
            <input type="hidden" name="callbackUrl" value={callbackUrl} />
            <div className="flex gap-2">
              <Input
                name="email"
                type="email"
                aria-label="Correo para login de desarrollo"
                placeholder="cualquier@correo.com"
                className="h-10"
              />
              <Button type="submit" variant="secondary" className="h-10" disabled={devPending}>
                Entrar
              </Button>
            </div>
          </form>
          <div className="mt-3 flex flex-wrap gap-2">
            {DEV_ACCOUNTS.map((a) => (
              <form key={a.email} action={devAction}>
                <input type="hidden" name="email" value={a.email} />
                <input type="hidden" name="callbackUrl" value={callbackUrl} />
                <Button type="submit" size="sm" variant="outline" disabled={devPending}>
                  {a.label}
                </Button>
              </form>
            ))}
          </div>
          {(devState.message || devState.fieldErrors?.email?.[0]) && (
            <p role="alert" className="text-destructive mt-2 text-sm">
              {devState.message ?? devState.fieldErrors?.email?.[0]}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
