"use client";

import { useActionState, useEffect, useState } from "react";
import { Loader2, Save, Send } from "lucide-react";
import { toast } from "sonner";
import { Field, inputClass, selectClass } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestPayoutAction, savePayoutMethodAction } from "@/server/actions/wallet";
import { initialActionState, type ActionState } from "@/server/actions/types";

function useToast(state: ActionState) {
  useEffect(() => {
    if (!state.message) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);
}

export function PayoutMethodForm({
  current,
}: {
  current: "BANK_TRANSFER" | "MOBILE_WALLET" | null;
}) {
  const [method, setMethod] = useState(current ?? "BANK_TRANSFER");
  const [state, action, pending] = useActionState(savePayoutMethodAction, initialActionState);
  useToast(state);
  const err = (k: string) => state.fieldErrors?.[k]?.[0];

  return (
    <form action={action} className="space-y-4">
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-2 text-sm font-medium">¿Cómo quieres recibir tu dinero?</legend>
        {(
          [
            ["BANK_TRANSFER", "Cuenta bancaria"],
            ["MOBILE_WALLET", "Billetera móvil"],
          ] as const
        ).map(([v, label]) => (
          <label
            key={v}
            className="border-border has-[:checked]:border-foreground has-[:checked]:bg-accent flex h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm"
          >
            <input
              type="radio"
              name="method"
              value={v}
              checked={method === v}
              onChange={() => setMethod(v)}
              className="accent-foreground"
            />
            {label}
          </label>
        ))}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="accountHolder" label="Titular" error={err("accountHolder")}>
          {(a) => (
            <Input
              {...a}
              name="accountHolder"
              autoComplete="name"
              className={inputClass}
              required
            />
          )}
        </Field>
        {method === "BANK_TRANSFER" ? (
          <>
            <Field id="bankName" label="Banco" error={err("bankName")}>
              {(a) => (
                <Input
                  {...a}
                  name="bankName"
                  placeholder="Ej.: Banco Agrícola"
                  className={inputClass}
                  required
                />
              )}
            </Field>
            <Field id="accountType" label="Tipo de cuenta" error={err("accountType")}>
              {(a) => (
                <select {...a} name="accountType" className={selectClass} defaultValue="AHORRO">
                  <option value="AHORRO">Ahorro</option>
                  <option value="CORRIENTE">Corriente</option>
                </select>
              )}
            </Field>
            <Field id="accountNumber" label="Número de cuenta" error={err("accountNumber")}>
              {(a) => (
                <Input
                  {...a}
                  name="accountNumber"
                  inputMode="numeric"
                  autoComplete="off"
                  className={inputClass}
                  required
                />
              )}
            </Field>
          </>
        ) : (
          <>
            <Field id="provider" label="Billetera" error={err("provider")}>
              {(a) => (
                <Input
                  {...a}
                  name="provider"
                  placeholder="Ej.: Tigo Money"
                  className={inputClass}
                  required
                />
              )}
            </Field>
            <Field id="phone" label="Número de celular" error={err("phone")}>
              {(a) => (
                <Input
                  {...a}
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="7000 0000"
                  className={inputClass}
                  required
                />
              )}
            </Field>
          </>
        )}
      </div>
      <p className="text-muted-foreground text-xs">
        Guardamos estos datos cifrados. Solo el equipo de pagos los ve.
      </p>
      <Button type="submit" variant="outline" className="h-10" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Save />} Guardar datos de pago
      </Button>
    </form>
  );
}

export function PayoutRequestForm({
  availableLabel,
  minLabel,
  disabledReason,
}: {
  availableLabel: string;
  minLabel: string;
  disabledReason: string | null;
}) {
  const [state, action, pending] = useActionState(requestPayoutAction, initialActionState);
  useToast(state);

  if (disabledReason) {
    return <p className="bg-muted/60 rounded-xl p-3 text-sm">{disabledReason}</p>;
  }
  return (
    <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <Field
        id="amount"
        label={`Monto a retirar (mínimo ${minLabel})`}
        error={state.fieldErrors?.amount?.[0]}
        className="flex-1"
      >
        {(a) => (
          <Input
            {...a}
            name="amount"
            inputMode="decimal"
            placeholder={availableLabel.replace("US$", "").replace("$", "")}
            className={inputClass}
            required
          />
        )}
      </Field>
      <Button type="submit" className="h-11" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Send />} Solicitar retiro
      </Button>
    </form>
  );
}
