import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Isotipo de Cliply: botón de reproducción (barra + play) dentro de un cuadro redondeado,
 * en lima sobre tinta. Es el mismo dibujo que `src/app/icon.svg` (favicon).
 * `glow` agrega el halo de neón para fondos oscuros.
 */
export function LogoMark({ className, glow = false }: { className?: string; glow?: boolean }) {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={cn(
        "size-7 shrink-0",
        glow && "drop-shadow-[0_0_10px_color-mix(in_oklch,var(--brand)_55%,transparent)]",
        className,
      )}
    >
      <rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="17"
        className="fill-ink stroke-brand"
        strokeWidth="4"
      />
      <rect x="18" y="19" width="8.5" height="26" rx="4.25" className="fill-brand" />
      <path
        d="M33 22.5 45.5 32 33 41.5Z"
        className="fill-brand stroke-brand"
        strokeWidth="5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({
  href = "/",
  className,
  glow = false,
}: {
  href?: string;
  className?: string;
  glow?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "font-heading inline-flex items-center gap-2 rounded-md text-xl font-semibold tracking-[-0.04em]",
        className,
      )}
      aria-label="Cliply, ir al inicio"
    >
      <LogoMark glow={glow} />
      <span>cliply</span>
    </Link>
  );
}
