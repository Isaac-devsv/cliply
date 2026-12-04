import { cn } from "@/lib/utils";

/**
 * Barras por día (una sola serie → un solo tono, sin leyenda; el título la nombra).
 * HTML puro: responsivo, con tooltip al pasar el mouse, y una
 * tabla oculta para lectores de pantalla.
 */
export type DailyBar = { day: string; value: number };

const DAY_FMT = new Intl.DateTimeFormat("es-SV", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

function dayLabel(day: string) {
  return DAY_FMT.format(new Date(`${day}T00:00:00Z`));
}

export function DailyBarChart({
  data,
  format,
  label,
  emptyText = "Aún no hay datos para mostrar.",
  className,
}: {
  data: DailyBar[];
  format: (n: number) => string;
  /** Qué mide la serie, p. ej. "Vistas verificadas". */
  label: string;
  emptyText?: string;
  className?: string;
}) {
  const max = Math.max(0, ...data.map((d) => d.value));
  const total = data.reduce((a, d) => a + d.value, 0);
  if (max === 0) {
    return (
      <div
        className={cn(
          "border-border text-muted-foreground grid h-40 place-items-center rounded-xl border border-dashed text-sm",
          className,
        )}
      >
        {emptyText}
      </div>
    );
  }
  const ticks = [0, Math.floor(data.length / 2), data.length - 1];
  return (
    <figure className={cn("space-y-2", className)}>
      <figcaption className="sr-only">
        {label} por día, últimos {data.length} días. Total: {format(total)}.
      </figcaption>
      <div className="relative">
        <div className="text-muted-foreground pointer-events-none absolute inset-x-0 top-0 flex items-center gap-2 text-[11px] tabular-nums">
          <span>{format(max)}</span>
          <span className="border-border flex-1 border-t border-dashed" />
        </div>
        <div className="flex h-40 items-end gap-0.5 pt-5" aria-hidden="true">
          {data.map((d) => (
            <div key={d.day} className="group relative flex h-full flex-1 items-end">
              <div
                className="bg-viz group-hover:bg-foreground w-full rounded-t-[4px] transition-colors"
                style={{ height: d.value > 0 ? `max(${(d.value / max) * 100}%, 3px)` : "0px" }}
              />
              <div className="bg-popover text-popover-foreground border-border pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-md border px-2 py-1 text-xs whitespace-nowrap shadow-md group-hover:block">
                <span className="text-muted-foreground">{dayLabel(d.day)}</span>{" "}
                <strong className="tabular-nums">{format(d.value)}</strong>
              </div>
            </div>
          ))}
        </div>
        <div className="border-border border-t" />
        <div className="text-muted-foreground relative mt-1 h-4 text-[11px]" aria-hidden="true">
          {ticks.map((i, n) => (
            <span
              key={i}
              className={cn(
                "absolute",
                n === 0 && "left-0",
                n === 1 && "left-1/2 -translate-x-1/2",
                n === 2 && "right-0",
              )}
            >
              {dayLabel(data[i]!.day)}
            </span>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>{label} por día</caption>
        <thead>
          <tr>
            <th scope="col">Día</th>
            <th scope="col">{label}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.day}>
              <td>{dayLabel(d.day)}</td>
              <td>{format(d.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
