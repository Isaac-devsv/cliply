import Link from "next/link";
import { useId } from "react";
import { ArrowRight, CircleHelp } from "lucide-react";
import { cn } from "@/lib/utils";

/** Tarjeta de métrica con explicación accesible (se muestra al pasar el cursor o enfocar "?"). */
export function KpiCard({
  label,
  value,
  hint,
  help,
  accent,
  link,
}: {
  label: string;
  value: string;
  hint: string;
  help: string;
  accent?: boolean;
  link?: { href: string; label: string };
}) {
  const id = useId();
  return (
    <div className="border-border bg-card relative flex flex-col rounded-2xl border p-4">
      <dt className="text-muted-foreground flex items-center justify-between gap-2 font-mono text-[11px] tracking-[0.12em] uppercase">
        <span className="flex items-center gap-1.5">
          <span
            className={cn("size-1.5 rounded-full", accent ? "bg-brand" : "bg-muted-foreground/60")}
            aria-hidden="true"
          />
          {label}
        </span>
        <span className="group/help relative">
          <button
            type="button"
            className="hover:text-foreground focus-visible:ring-ring/50 -m-1 grid size-6 place-items-center rounded-full outline-none focus-visible:ring-2"
            aria-label={`Qué significa: ${label}`}
            aria-describedby={id}
          >
            <CircleHelp className="size-3.5" aria-hidden="true" />
          </button>
          <span
            id={id}
            role="tooltip"
            className="border-border bg-popover text-popover-foreground pointer-events-none invisible absolute top-7 right-0 z-20 w-56 rounded-xl border p-3 font-sans text-xs leading-relaxed tracking-normal normal-case opacity-0 shadow-lg transition-opacity group-focus-within/help:visible group-focus-within/help:opacity-100 group-hover/help:visible group-hover/help:opacity-100"
          >
            {help}
          </span>
        </span>
      </dt>
      <dd
        className={cn(
          "font-heading mt-2 text-2xl font-bold tabular-nums",
          accent && value !== "—" && "text-brand",
        )}
      >
        {value}
      </dd>
      <dd className="text-muted-foreground mt-0.5 text-xs">{hint}</dd>
      {link && (
        <dd className="mt-auto pt-2">
          <Link
            href={link.href}
            className="text-brand inline-flex items-center gap-1 text-xs font-medium underline-offset-4 hover:underline"
          >
            {link.label} <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </dd>
      )}
    </div>
  );
}
