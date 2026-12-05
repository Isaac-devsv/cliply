"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FiscalForm } from "./fiscal-form";

export function FiscalPanel({
  summary,
  email,
}: {
  summary: { legalName: string; idLabel: string; typeLabel: string; updated: string } | null;
  email: string;
}) {
  const [editing, setEditing] = useState(!summary);
  if (summary && !editing) {
    return (
      <div className="border-border bg-card flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="text-success mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">{summary.legalName}</p>
            <p className="text-muted-foreground text-sm">
              {summary.typeLabel} · {summary.idLabel} · actualizada {summary.updated}
            </p>
          </div>
        </div>
        <Button variant="outline" onClick={() => setEditing(true)}>
          Actualizar
        </Button>
      </div>
    );
  }
  return (
    <div className="border-border bg-card rounded-2xl border p-5 sm:p-7">
      <FiscalForm defaultEmail={email} onDone={() => setEditing(false)} />
      {summary && (
        <Button variant="ghost" className="mt-3" onClick={() => setEditing(false)}>
          Cancelar
        </Button>
      )}
    </div>
  );
}
