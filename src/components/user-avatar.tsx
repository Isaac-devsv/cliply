/* eslint-disable @next/next/no-img-element -- avatares privados servidos por /api/archivos */
import { cn } from "@/lib/utils";
import { avatarSrc } from "@/lib/uploads";

function initialsOf(name: string) {
  return (
    name
      .replace(/^@/, "")
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "?"
  );
}

/**
 * Foto de perfil o, si no hay, iniciales sobre lima. `image` es la columna User.image
 * (clave interna "avatars/…" o URL https).
 */
export function UserAvatar({
  image,
  name,
  className,
  bot,
}: {
  image?: string | null;
  name: string;
  className?: string;
  /** Avatar del bot de Cliply. */
  bot?: boolean;
}) {
  const src = bot ? "/icon.svg" : avatarSrc(image);
  const base = cn(
    "relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-full text-xs font-semibold",
    className,
  );
  if (src) {
    return (
      <span className={cn(base, bot && "bg-black p-1.5")} aria-hidden="true">
        <img src={src} alt="" className="size-full object-cover" loading="lazy" />
      </span>
    );
  }
  return (
    <span className={cn(base, "bg-brand text-brand-foreground font-heading")} aria-hidden="true">
      {initialsOf(name)}
    </span>
  );
}
