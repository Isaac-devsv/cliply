import type { Role } from "@prisma/client";

/** Funciones puras de roles (sin I/O) para poder testearlas. */

export const ACTIVE_ROLE_COOKIE = "cliply_role";

export const ROLE_LABELS: Record<Role, string> = {
  ADVERTISER: "Anunciante",
  CLIPPER: "Clipero",
  ADMIN: "Admin",
};

export const ROLE_HOME: Record<Role, string> = {
  ADVERTISER: "/anunciante",
  CLIPPER: "/clipero",
  ADMIN: "/admin",
};

/** Prefijo de ruta → rol requerido. */
export const PROTECTED_PREFIXES: ReadonlyArray<readonly [string, Role]> = [
  ["/anunciante", "ADVERTISER"],
  ["/clipero", "CLIPPER"],
  ["/admin", "ADMIN"],
];

const ROLE_PRIORITY: Role[] = ["ADVERTISER", "CLIPPER", "ADMIN"];

export function isRole(value: unknown): value is Role {
  return value === "ADVERTISER" || value === "CLIPPER" || value === "ADMIN";
}

export function hasRole(roles: readonly Role[], role: Role): boolean {
  return roles.includes(role);
}

/**
 * Rol activo: el de la cookie si el usuario lo tiene; si no, el primero según prioridad.
 * Devuelve null si el usuario aún no tiene roles (debe pasar por onboarding).
 */
export function resolveActiveRole(
  roles: readonly Role[],
  cookieValue?: string | null,
): Role | null {
  if (cookieValue && isRole(cookieValue) && roles.includes(cookieValue)) return cookieValue;
  return ROLE_PRIORITY.find((r) => roles.includes(r)) ?? null;
}

/** Rol que exige una ruta, o null si es pública. */
export function requiredRoleForPath(pathname: string): Role | null {
  for (const [prefix, role] of PROTECTED_PREFIXES) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return role;
  }
  return null;
}

/** A dónde mandar a un usuario recién autenticado. */
export function homeFor(roles: readonly Role[], cookieValue?: string | null): string {
  const active = resolveActiveRole(roles, cookieValue);
  return active ? ROLE_HOME[active] : "/onboarding";
}

/** Solo permitimos redirecciones internas (evita open redirects). */
export function safeCallbackUrl(url: string | null | undefined, fallback = "/"): string {
  if (!url || !url.startsWith("/") || url.startsWith("//") || url.startsWith("/\\"))
    return fallback;
  return url;
}
