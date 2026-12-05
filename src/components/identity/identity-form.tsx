"use client";

import { useActionState, useEffect, useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Field, inputClass } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ID_DOC_LABELS, ID_DOC_TYPES } from "@/lib/identity/schema";
import { submitIdentityAction } from "@/server/actions/identity";
import { initialActionState } from "@/server/actions/types";

const fileClass =
  "border-border bg-background file:bg-accent file:text-foreground block w-full cursor-pointer rounded-lg border text-sm file:mr-3 file:h-10 file:cursor-pointer file:border-0 file:px-3 file:font-medium";

export function IdentityForm({
  defaultName,
  role = "CLIPPER",
}: {
  defaultName: string;
  role?: "CLIPPER" | "ADVERTISER";
}) {
  const [docType, setDocType] = useState<(typeof ID_DOC_TYPES)[number]>("DUI");
  const [state, action, pending] = useActionState(submitIdentityAction, initialActionState);
  const err = (k: string) => state.fieldErrors?.[k]?.[0];

  useEffect(() => {
    if (!state.message) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="role" value={role} />
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-2 text-sm font-medium">Tipo de documento</legend>
        {ID_DOC_TYPES.map((v) => (
          <label
            key={v}
            className="border-border has-[:checked]:border-brand has-[:checked]:bg-brand/10 flex h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm"
          >
            <input
              type="radio"
              name="docType"
              value={v}
              checked={docType === v}
              onChange={() => setDocType(v)}
              className="accent-brand"
            />
            {ID_DOC_LABELS[v]}
          </label>
        ))}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="fullName"
          label="Nombre completo"
          hint="Tal como aparece en tu documento."
          error={err("fullName")}
          className="sm:col-span-2"
        >
          {(a) => (
            <Input
              {...a}
              name="fullName"
              defaultValue={defaultName}
              autoComplete="name"
              className={inputClass}
              required
            />
          )}
        </Field>
        <Field
          id="docNumber"
          label={docType === "DUI" ? "Número de DUI" : "Número de pasaporte"}
          error={err("docNumber")}
        >
          {(a) => (
            <Input
              {...a}
              name="docNumber"
              placeholder={docType === "DUI" ? "00000000-0" : "A1234567"}
              inputMode={docType === "DUI" ? "numeric" : "text"}
              autoComplete="off"
              className={inputClass}
              required
            />
          )}
        </Field>
        <Field id="birthDate" label="Fecha de nacimiento" error={err("birthDate")}>
          {(a) => <Input {...a} type="date" name="birthDate" className={inputClass} required />}
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="docFront"
          label="Foto del frente"
          hint="PNG, JPG o WebP, hasta 5 MB. Que se lean bien los datos."
          error={err("docFront")}
        >
          {(a) => (
            <input
              {...a}
              type="file"
              name="docFront"
              accept="image/png,image/jpeg,image/webp"
              className={fileClass}
              required
            />
          )}
        </Field>
        <Field
          id="docBack"
          label={docType === "DUI" ? "Foto del reverso" : "Foto del reverso (opcional)"}
          hint={
            docType === "DUI"
              ? "El lado con el código de barras."
              : "Solo si tu pasaporte la tiene."
          }
          error={err("docBack")}
        >
          {(a) => (
            <input
              {...a}
              type="file"
              name="docBack"
              accept="image/png,image/jpeg,image/webp"
              className={fileClass}
              required={docType === "DUI"}
            />
          )}
        </Field>
        <Field
          id="selfie"
          label="Selfie con tu documento"
          hint="Tu cara y el documento juntos, sin lentes oscuros ni gorra."
          error={err("selfie")}
          className="sm:col-span-2"
        >
          {(a) => (
            <input
              {...a}
              type="file"
              name="selfie"
              accept="image/png,image/jpeg,image/webp"
              className={fileClass}
              required
            />
          )}
        </Field>
      </div>

      <Button type="submit" variant="brand" className="h-10" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <ShieldCheck />}
        Enviar a revisión
      </Button>
    </form>
  );
}
