import { cn } from "@/lib/utils";

/** Barra de progreso fina con etiqueta y porcentaje (presupuesto restante, avance, etc.). */
export function Meter({
  label,
  value,
  valueLabel,
  className,
  tone = "brand",
}: {
  label: string;
  /** 0–1 */
  value: number;
  valueLabel?: string;
  className?: string;
  tone?: "brand" | "warning" | "muted";
}) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className={className}>
      <div className="text-muted-foreground mb-1.5 flex justify-between text-xs">
        <span>{label}</span>
        <span className="text-foreground font-medium tabular-nums">{valueLabel ?? `${pct}%`}</span>
      </div>
      <div
        className="bg-muted h-1.5 overflow-hidden rounded-full"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      >
        <div
          className={cn(
            "h-full rounded-full",
            tone === "brand" && "bg-brand",
            tone === "warning" && "bg-warning",
            tone === "muted" && "bg-muted-foreground/50",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
