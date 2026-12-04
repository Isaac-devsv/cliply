import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-7", className)}>
      <rect width="32" height="32" rx="9" className="fill-brand" />
      {/* Dos "cortes" de clip sobre un botón de play */}
      <path d="M12 9.5v13l10.5-6.5z" className="fill-brand-foreground" />
      <path
        d="M7 11h3M7 16h2M7 21h3"
        strokeWidth="2"
        strokeLinecap="round"
        className="stroke-brand-foreground"
      />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "font-heading inline-flex items-center gap-2 rounded-md text-xl font-bold tracking-tight",
        className,
      )}
      aria-label="Cliply, ir al inicio"
    >
      <LogoMark />
      <span>cliply</span>
    </Link>
  );
}
