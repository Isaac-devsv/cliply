import type { Role } from "@prisma/client";

export type NavIcon =
  | "home"
  | "megaphone"
  | "plus"
  | "compass"
  | "clapperboard"
  | "wallet"
  | "banknote"
  | "shield"
  | "flag"
  | "book"
  | "users";

export type NavItem = {
  href: string;
  label: string;
  icon: NavIcon;
  /** Pantalla aún no construida: se muestra deshabilitada con la etiqueta "Pronto". */
  soon?: boolean;
};

export const NAV: Record<Role, NavItem[]> = {
  ADVERTISER: [
    { href: "/anunciante", label: "Inicio", icon: "home" },
    { href: "/anunciante/campanas", label: "Campañas", icon: "megaphone" },
    { href: "/anunciante/campanas/nueva", label: "Nueva", icon: "plus" },
  ],
  CLIPPER: [
    { href: "/clipero", label: "Inicio", icon: "home" },
    { href: "/clipero/campanas", label: "Explorar", icon: "compass", soon: true },
    { href: "/clipero/clips", label: "Mis clips", icon: "clapperboard", soon: true },
    { href: "/clipero/billetera", label: "Billetera", icon: "wallet", soon: true },
  ],
  ADMIN: [
    { href: "/admin", label: "Inicio", icon: "home" },
    { href: "/admin/depositos", label: "Depósitos", icon: "banknote" },
    { href: "/admin/campanas", label: "Campañas", icon: "megaphone" },
    { href: "/admin/revision", label: "Revisión", icon: "shield", soon: true },
    { href: "/admin/fraude", label: "Fraude", icon: "flag", soon: true },
    { href: "/admin/retiros", label: "Retiros", icon: "wallet", soon: true },
    { href: "/admin/ledger", label: "Ledger", icon: "book" },
    { href: "/admin/usuarios", label: "Usuarios", icon: "users", soon: true },
  ],
};
