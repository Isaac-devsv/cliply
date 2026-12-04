/** Esqueleto de carga para los paneles (respeta prefers-reduced-motion vía motion-safe). */
export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-6">
      <span className="sr-only">Cargando…</span>
      <div className="space-y-2">
        <div className="bg-muted h-8 w-48 rounded-lg motion-safe:animate-pulse" />
        <div className="bg-muted h-4 w-80 max-w-full rounded motion-safe:animate-pulse" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="bg-muted h-24 rounded-2xl motion-safe:animate-pulse" />
        ))}
      </div>
      <div className="bg-muted h-64 rounded-2xl motion-safe:animate-pulse" />
    </div>
  );
}
