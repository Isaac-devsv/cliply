import Link from "next/link";
import { cn } from "@/lib/utils";

/** Pestañas tipo píldora que navegan por URL (p. ej. Activas / Finalizadas). */
export function PillTabs({
  tabs,
  active,
  label,
  className,
}: {
  tabs: { key: string; label: string; href: string; count?: number }[];
  active: string;
  label: string;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={cn("bg-muted/60 inline-flex rounded-full p-1", className)}>
      {tabs.map((t) => {
        const on = t.key === active;
        return (
          <Link
            key={t.key}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "focus-visible:ring-ring/50 rounded-full px-4 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-3",
              on
                ? "bg-brand text-brand-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={cn("ml-1.5 tabular-nums", on ? "opacity-80" : "opacity-60")}>
                {t.count}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
