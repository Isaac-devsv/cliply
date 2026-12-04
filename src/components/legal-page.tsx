import { TriangleAlert } from "lucide-react";

export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <article className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <div
        role="note"
        className="border-warning/50 bg-warning/10 mb-8 flex gap-3 rounded-xl border p-4 text-sm"
      >
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <p>
          <strong>Borrador para revisión legal.</strong> Esta plantilla no es un documento final ni
          constituye asesoría legal. Debe revisarla un abogado autorizado en El Salvador antes de
          publicarse.
        </p>
      </div>
      <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
      <p className="text-muted-foreground mt-2 text-sm">Última actualización: {updated}</p>
      <div className="mt-10 space-y-6 leading-relaxed [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-2">
        {children}
      </div>
    </article>
  );
}
