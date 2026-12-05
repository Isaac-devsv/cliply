import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/** Aviso: la verificación de identidad es obligatoria para fondear campañas. */
export function IdentityNotice({ className }: { className?: string }) {
  return (
    <Link
      href="/anunciante/verificacion"
      className={cn(
        "border-warning/50 bg-warning/10 hover:bg-warning/20 flex items-center gap-3 rounded-2xl border p-4 text-sm transition-colors",
        className,
      )}
    >
      <ShieldCheck className="size-5 shrink-0" aria-hidden="true" />
      <span className="flex-1">
        <strong>Verifica tu identidad.</strong> Es un trámite único y obligatorio para fondear
        campañas. Puedes crear y guardar campañas mientras tanto.
      </span>
      <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
    </Link>
  );
}
