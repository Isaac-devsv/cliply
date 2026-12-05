import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/** Aviso: la información fiscal es obligatoria para enviar campañas a fondeo. */
export function FiscalNotice({ className }: { className?: string }) {
  return (
    <Link
      href="/anunciante/fiscal"
      className={cn(
        "border-warning/50 bg-warning/10 hover:bg-warning/20 flex items-center gap-3 rounded-2xl border p-4 text-sm transition-colors",
        className,
      )}
    >
      <ShieldCheck className="size-5 shrink-0" aria-hidden="true" />
      <span className="flex-1">
        <strong>Completa tu información fiscal.</strong> Es obligatoria para fondear campañas y es
        la que aparece en el contrato de servicios. Se guarda cifrada.
      </span>
      <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
    </Link>
  );
}
