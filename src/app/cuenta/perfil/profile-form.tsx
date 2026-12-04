"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { Field, inputClass } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { updateProfileAction } from "@/server/actions/account";
import { initialActionState } from "@/server/actions/types";

export function ProfileForm({ name, bio }: { name: string; bio: string }) {
  const [state, action, pending] = useActionState(updateProfileAction, initialActionState);
  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
    else if (!state.ok && state.message) toast.error(state.message);
  }, [state]);
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field id="name" label="Nombre visible" error={state.fieldErrors?.name?.[0]}>
        {(a) => (
          <Input
            {...a}
            name="name"
            defaultValue={name}
            maxLength={60}
            autoComplete="name"
            className={inputClass}
            required
          />
        )}
      </Field>
      <Field
        id="bio"
        label="Sobre ti"
        hint="Opcional. Cuéntales a los anunciantes qué tipo de contenido haces (máx. 280)."
        error={state.fieldErrors?.bio?.[0]}
      >
        {(a) => <Textarea {...a} name="bio" defaultValue={bio} maxLength={280} rows={3} />}
      </Field>
      <Button type="submit" disabled={pending} className="h-10">
        {pending ? "Guardando…" : "Guardar perfil"}
      </Button>
    </form>
  );
}
