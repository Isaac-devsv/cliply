/** Iniciales para el avatar: "Ana López" → "AL"; sin nombre, a partir del correo. */
export function initials(name: string | null, email: string): string {
  const base = name?.trim() || email;
  return (
    base
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "?"
  );
}
