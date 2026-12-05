"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import { Pin, PinOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Field, inputClass, selectClass } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ANNOUNCEMENT_AUDIENCES, AUDIENCE_LABELS } from "@/lib/announcements/schema";
import {
  createAnnouncementAction,
  deleteAnnouncementAction,
  pinAnnouncementAction,
} from "@/server/actions/announcements";
import { initialActionState } from "@/server/actions/types";

export function AnnouncementForm() {
  const [state, action, pending] = useActionState(createAnnouncementAction, initialActionState);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) {
      toast.success(state.message ?? "Listo");
      formRef.current?.reset();
    } else if (state.message) toast.error(state.message);
  }, [state]);
  const err = (k: string) => state.fieldErrors?.[k]?.[0];
  return (
    <form ref={formRef} action={action} className="space-y-4">
      <Field id="a-title" label="Título" error={err("title")}>
        {(a) => <Input {...a} name="title" maxLength={120} required className={inputClass} />}
      </Field>
      <Field
        id="a-body"
        label="Mensaje"
        hint="Texto simple. Los enlaces https se vuelven clicables."
        error={err("body")}
      >
        {(a) => <Textarea {...a} name="body" rows={6} maxLength={4000} required />}
      </Field>
      <Field id="a-audience" label="Para" error={err("audience")}>
        {(a) => (
          <select {...a} name="audience" defaultValue="ALL" className={selectClass}>
            {ANNOUNCEMENT_AUDIENCES.map((v) => (
              <option key={v} value={v}>
                {AUDIENCE_LABELS[v]}
              </option>
            ))}
          </select>
        )}
      </Field>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="pinned" className="accent-brand size-4" />
        Fijar arriba
      </label>
      <Button type="submit" variant="brand" className="h-11 w-full" disabled={pending}>
        {pending ? "Publicando…" : "Publicar anuncio"}
      </Button>
    </form>
  );
}

export function AnnouncementRowActions({ id, pinned }: { id: string; pinned: boolean }) {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; message?: string }>) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) toast.error(r.message ?? "No se pudo completar");
    });
  return (
    <div className="mt-3 flex gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => run(() => pinAnnouncementAction(id, !pinned))}
      >
        {pinned ? <PinOff /> : <Pin />} {pinned ? "Desfijar" : "Fijar"}
      </Button>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={pending}
        className="text-destructive"
        onClick={() => run(() => deleteAnnouncementAction(id))}
      >
        <Trash2 /> Eliminar
      </Button>
    </div>
  );
}
