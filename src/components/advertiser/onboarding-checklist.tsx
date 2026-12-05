import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

type Step = { label: string; hint?: string; href?: string; done: boolean };

/** "Pon tu cuenta en marcha": pasos para lanzar la primera campaña. Se oculta al completarlos. */
export function OnboardingChecklist({ steps }: { steps: Step[] }) {
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length) return null;
  const nextIndex = steps.findIndex((s) => !s.done);
  const next = steps[nextIndex];
  return (
    <section
      className="border-border bg-card rounded-2xl border p-5"
      aria-labelledby="onboarding-title"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="onboarding-title" className="font-heading text-lg font-semibold">
            Pon tu cuenta en marcha
          </h2>
          <p className="text-muted-foreground text-sm">
            Siguiente paso: {next?.label.toLowerCase()}.
          </p>
        </div>
        <span className="font-mono text-sm font-semibold tabular-nums">
          {done}/{steps.length}
        </span>
      </div>
      <div
        className="bg-muted mt-4 h-1.5 overflow-hidden rounded-full"
        role="progressbar"
        aria-label="Pasos completados"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={done}
      >
        <div
          className="bg-brand h-full rounded-full transition-[width] duration-500"
          style={{ width: `${(done / steps.length) * 100}%` }}
        />
      </div>
      <ol className="mt-4 space-y-2">
        {steps.map((s, i) => {
          const current = i === nextIndex;
          const body = (
            <>
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-full border text-xs font-semibold",
                  s.done
                    ? "bg-brand border-brand text-brand-foreground"
                    : current
                      ? "border-brand text-brand"
                      : "border-border text-muted-foreground",
                )}
                aria-hidden="true"
              >
                {s.done ? <Check className="size-4" /> : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block text-sm",
                    s.done ? "text-muted-foreground line-through" : "font-medium",
                  )}
                >
                  {s.label}
                  <span className="sr-only">{s.done ? " (listo)" : " (pendiente)"}</span>
                </span>
                {current && s.hint && (
                  <span className="text-muted-foreground block text-xs">{s.hint}</span>
                )}
              </span>
              {!s.done && s.href && (
                <ChevronRight
                  className="text-muted-foreground size-4 shrink-0"
                  aria-hidden="true"
                />
              )}
            </>
          );
          const cls = cn(
            "flex items-center gap-3 rounded-xl px-3 py-2.5",
            current ? "bg-brand/10 ring-brand/30 ring-1" : "bg-muted/30",
          );
          return (
            <li key={s.label}>
              {!s.done && s.href ? (
                <Link
                  href={s.href}
                  className={cn(
                    cls,
                    "hover:bg-muted focus-visible:ring-ring/50 outline-none focus-visible:ring-3",
                  )}
                >
                  {body}
                </Link>
              ) : (
                <div className={cls}>{body}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
