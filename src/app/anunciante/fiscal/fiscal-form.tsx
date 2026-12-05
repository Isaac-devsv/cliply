"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Field, inputClass, selectClass } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { COUNTRIES } from "@/lib/access/options";
import { DOC_TYPES, SV_DEPARTMENTS, TAX_ID_TYPES } from "@/lib/advertiser/fiscal";
import { cn } from "@/lib/utils";
import { saveFiscalAction } from "@/server/actions/advertiser";
import { initialActionState } from "@/server/actions/types";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="text-muted-foreground mb-3 text-xs font-semibold tracking-wider uppercase">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

export function FiscalForm({
  defaultEmail,
  onDone,
}: {
  defaultEmail: string;
  onDone?: () => void;
}) {
  const [state, action, pending] = useActionState(saveFiscalAction, initialActionState);
  const [type, setType] = useState<"NATURAL" | "COMPANY" | null>(null);
  const [country, setCountry] = useState("SV");
  const err = (k: string) => state.fieldErrors?.[k]?.[0];
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (!state.message) return;
    if (state.ok) {
      toast.success(state.message);
      done.current?.();
    } else toast.error(state.message);
  }, [state]);

  const text = (name: string, label: string, props: React.ComponentProps<"input"> = {}) => (
    <Field id={`f-${name}`} label={label} error={err(name)}>
      {(a) => <Input {...a} name={name} className={inputClass} {...props} />}
    </Field>
  );
  const select = (
    name: string,
    label: string,
    options: ReadonlyArray<readonly [string, string]>,
    props: React.ComponentProps<"select"> = {},
  ) => (
    <Field id={`f-${name}`} label={label} error={err(name)}>
      {(a) => (
        <select {...a} name={name} defaultValue="" className={selectClass} {...props}>
          <option value="" disabled>
            Elige…
          </option>
          {options.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      )}
    </Field>
  );

  return (
    <form action={action} className="space-y-8" noValidate>
      <fieldset>
        <legend className="mb-3 font-semibold">
          ¿Contratas como persona natural o como empresa?
        </legend>
        <div className="flex flex-wrap gap-3">
          {(
            [
              ["NATURAL", "Persona natural"],
              ["COMPANY", "Empresa"],
            ] as const
          ).map(([v, l]) => (
            <label
              key={v}
              className={cn(
                "focus-within:ring-ring/50 flex cursor-pointer items-center gap-2 rounded-xl border-2 px-4 py-3 text-sm font-medium focus-within:ring-3",
                type === v
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-foreground/40",
              )}
            >
              <input
                type="radio"
                name="personType"
                value={v}
                checked={type === v}
                onChange={() => setType(v)}
                className="accent-primary size-4"
              />
              {l}
            </label>
          ))}
        </div>
      </fieldset>

      {type === "NATURAL" && (
        <Section title="Identificación">
          <div className="grid gap-4 sm:grid-cols-2">
            {text("firstNames", "Nombres", { autoComplete: "given-name" })}
            {text("lastNames", "Apellidos", { autoComplete: "family-name" })}
            {select("docType", "Tipo de documento", DOC_TYPES)}
            {text("docNumber", "Número de documento", {
              autoComplete: "off",
              placeholder: "00000000-0",
            })}
            {select("docCountry", "País que emitió el documento", COUNTRIES)}
          </div>
        </Section>
      )}

      {type === "COMPANY" && (
        <>
          <Section title="Identificación">
            <div className="grid gap-4 sm:grid-cols-2">
              {text("legalName", "Razón social", { autoComplete: "organization" })}
              {select("incorporationCountry", "País de constitución", COUNTRIES)}
              {select("taxIdType", "Tipo de identificación fiscal", TAX_ID_TYPES)}
              {text("taxIdNumber", "Número de identificación fiscal", { autoComplete: "off" })}
              {text("nrc", "NRC (opcional)", { autoComplete: "off", inputMode: "numeric" })}
            </div>
          </Section>
          <Section title="Representante legal">
            <div className="grid gap-4 sm:grid-cols-2">
              {text("repName", "Nombre completo del representante legal")}
              {text("repPosition", "Cargo")}
              {select("repDocType", "Tipo de documento", DOC_TYPES)}
              {text("repDocNumber", "Número de documento", { autoComplete: "off" })}
            </div>
          </Section>
        </>
      )}

      {type && (
        <>
          <Section title="Dirección fiscal">
            <div className="grid gap-4 sm:grid-cols-2">
              {select("country", "País", COUNTRIES, {
                defaultValue: "SV",
                onChange: (e) => setCountry(e.target.value),
              })}
              {country === "SV"
                ? select(
                    "department",
                    "Departamento",
                    SV_DEPARTMENTS.map((d) => [d, d] as const),
                  )
                : text("department", "Departamento / estado")}
              {text("city", "Ciudad o municipio", { autoComplete: "address-level2" })}
              {text("postalCode", "Código postal (opcional)", { autoComplete: "postal-code" })}
            </div>
            {text("street", "Dirección", { autoComplete: "street-address" })}
          </Section>
          <Section title="Contacto">
            <div className="grid gap-4 sm:grid-cols-2">
              {text("email", "Correo", {
                type: "email",
                defaultValue: defaultEmail,
                autoComplete: "email",
              })}
              {text("phone", "Teléfono", {
                type: "tel",
                placeholder: "+503 7000-0000",
                autoComplete: "tel",
              })}
            </div>
          </Section>
          {state.message && !state.ok && (
            <p role="alert" className="text-destructive text-sm">
              {state.message}
            </p>
          )}
          <Button type="submit" className="h-11 px-6" disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Guardar información fiscal
          </Button>
        </>
      )}
    </form>
  );
}
