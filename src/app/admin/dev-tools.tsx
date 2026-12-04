"use client";

import { useActionState, useEffect } from "react";
import { Loader2, Play } from "lucide-react";
import { toast } from "sonner";
import { selectClass } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { runJobsDevAction } from "@/server/actions/admin-money";
import { initialActionState } from "@/server/actions/types";

export function DevTools() {
  const [state, action, pending] = useActionState(runJobsDevAction, initialActionState);
  useEffect(() => {
    if (!state.message) return;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);

  return (
    <section
      className="border-border rounded-2xl border border-dashed p-5"
      aria-labelledby="dev-title"
    >
      <h2 id="dev-title" className="text-lg font-semibold">
        Herramientas de desarrollo
      </h2>
      <p className="text-muted-foreground mb-4 text-sm">
        Corre los jobs a mano. Solo existen fuera de producción. En producción corren por cron.
      </p>
      <form action={action} className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="job" className="text-sm font-medium">
            Job
          </label>
          <select id="job" name="job" defaultValue="all" className={selectClass}>
            <option value="snapshots">Snapshots + ganancias</option>
            <option value="close">Cerrar campañas vencidas</option>
            <option value="release">Liberar ganancias</option>
            <option value="all">Todos</option>
          </select>
        </div>
        <div className="space-y-1">
          <label htmlFor="advanceHours" className="text-sm font-medium">
            Simular horas después
          </label>
          <Input
            id="advanceHours"
            name="advanceHours"
            type="number"
            min={0}
            max={2160}
            defaultValue={0}
            className="h-10 w-28"
          />
        </div>
        <label className="flex h-10 items-center gap-2 text-sm">
          <input type="checkbox" name="forceRelease" className="accent-foreground size-4" />
          Ignorar retención
        </label>
        <Button type="submit" variant="outline" className="h-10" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <Play />} Correr
        </Button>
      </form>
    </section>
  );
}
