"use client";

import { useActionState, useState } from "react";
import { Check, Clapperboard, Loader2, Megaphone } from "lucide-react";
import type { Role } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { VERTICALS, VERTICAL_LABELS } from "@/lib/validation/auth";
import { completeOnboardingAction } from "@/server/actions/onboarding";
import { initialActionState } from "@/server/actions/types";

const ROLE_OPTIONS = [
  {
    value: "ADVERTISER" as const,
    title: "Soy anunciante",
    description:
      "Quiero que cliperos difundan mi contenido o marca y pagar solo por vistas verificadas.",
    icon: Megaphone,
  },
  {
    value: "CLIPPER" as const,
    title: "Soy clipero",
    description: "Quiero crear clips en mi TikTok y ganar por cada mil vistas verificadas.",
    icon: Clapperboard,
  },
];

function FieldError({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null;
  return (
    <p id={id} className="text-destructive text-sm">
      {msg}
    </p>
  );
}

export function OnboardingForm({
  defaultName,
  existingRoles,
  defaultCompany,
}: {
  defaultName: string;
  existingRoles: Role[];
  defaultCompany: string;
}) {
  const [state, action, pending] = useActionState(completeOnboardingAction, initialActionState);
  const [selected, setSelected] = useState<Role[]>(existingRoles);
  const err = (k: string) => state.fieldErrors?.[k]?.[0];
  const needsAdvertiserProfile =
    selected.includes("ADVERTISER") && !existingRoles.includes("ADVERTISER");

  function toggle(role: Role) {
    if (existingRoles.includes(role)) return;
    setSelected((s) => (s.includes(role) ? s.filter((r) => r !== role) : [...s, role]));
  }

  return (
    <form action={action} className="mt-8 space-y-8" noValidate>
      <fieldset className="space-y-3">
        <legend className="font-heading mb-3 text-lg font-semibold">
          ¿Cómo vas a usar Cliply?
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {ROLE_OPTIONS.map((opt) => {
            const checked = selected.includes(opt.value);
            const locked = existingRoles.includes(opt.value);
            const Icon = opt.icon;
            return (
              <label
                key={opt.value}
                className={cn(
                  "bg-card focus-within:ring-ring/50 relative flex cursor-pointer flex-col gap-2 rounded-2xl border-2 p-5 transition-colors focus-within:ring-3",
                  checked ? "border-primary" : "border-border hover:border-foreground/30",
                  locked && "cursor-default opacity-70",
                )}
              >
                <input
                  type="checkbox"
                  name="roles"
                  value={opt.value}
                  checked={checked}
                  onChange={() => toggle(opt.value)}
                  disabled={locked}
                  className="sr-only"
                />
                <span
                  className={cn(
                    "absolute top-4 right-4 grid size-6 place-items-center rounded-full border-2",
                    checked ? "border-primary bg-primary text-primary-foreground" : "border-border",
                  )}
                  aria-hidden="true"
                >
                  {checked && <Check className="size-3.5" />}
                </span>
                <Icon className="size-6" aria-hidden="true" />
                <span className="font-semibold">
                  {opt.title}
                  {locked && (
                    <span className="text-muted-foreground ml-2 text-xs font-normal">
                      (ya lo tienes)
                    </span>
                  )}
                </span>
                <span className="text-muted-foreground text-sm">{opt.description}</span>
              </label>
            );
          })}
        </div>
        <FieldError id="roles-error" msg={err("roles")} />
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor="name">Tu nombre</Label>
        <Input
          id="name"
          name="name"
          defaultValue={defaultName}
          autoComplete="name"
          className="h-11 text-base"
          aria-invalid={Boolean(err("name"))}
          aria-describedby={err("name") ? "name-error" : undefined}
        />
        <FieldError id="name-error" msg={err("name")} />
      </div>

      {needsAdvertiserProfile && (
        <fieldset className="border-border bg-card space-y-5 rounded-2xl border p-5">
          <legend className="font-heading px-1 text-lg font-semibold">Datos del anunciante</legend>
          <div className="space-y-2">
            <Label htmlFor="companyName">Marca, empresa o proyecto</Label>
            <Input
              id="companyName"
              name="companyName"
              defaultValue={defaultCompany}
              placeholder="Ej. Pupusería La Esquina, Podcast Cuscatleco"
              className="h-11 text-base"
              aria-invalid={Boolean(err("companyName"))}
              aria-describedby={err("companyName") ? "company-error" : undefined}
            />
            <FieldError id="company-error" msg={err("companyName")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="vertical">¿Qué tipo de anunciante eres?</Label>
            <select
              id="vertical"
              name="vertical"
              defaultValue=""
              className="border-input bg-background focus-visible:border-ring focus-visible:ring-ring/50 h-11 w-full rounded-lg border px-3 text-base outline-none focus-visible:ring-3"
              aria-invalid={Boolean(err("vertical"))}
              aria-describedby={err("vertical") ? "vertical-error" : undefined}
            >
              <option value="" disabled>
                Elige una opción
              </option>
              {VERTICALS.map((v) => (
                <option key={v} value={v}>
                  {VERTICAL_LABELS[v]}
                </option>
              ))}
            </select>
            <FieldError id="vertical-error" msg={err("vertical")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="taxId">
              NIT o NRC <span className="text-muted-foreground font-normal">(opcional)</span>
            </Label>
            <Input id="taxId" name="taxId" className="h-11 text-base" inputMode="numeric" />
          </div>
        </fieldset>
      )}

      {state.message && (
        <p role="alert" className="text-destructive text-sm">
          {state.message}
        </p>
      )}

      <Button type="submit" className="h-12 w-full text-base sm:w-auto sm:px-8" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />}
        Continuar
      </Button>
    </form>
  );
}
