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
    { href: "/anunciante/pagos", label: "Pagos", icon: "banknote" },
  ],
  CLIPPER: [
    { href: "/clipero", label: "Inicio", icon: "home" },
    { href: "/clipero/campanas", label: "Explorar", icon: "compass" },
    { href: "/clipero/clips", label: "Mis clips", icon: "clapperboard" },
    { href: "/clipero/billetera", label: "Dinero", icon: "wallet" },
  ],
  ADMIN: [
    { href: "/admin", label: "Inicio", icon: "home" },
    { href: "/admin/depositos", label: "Depósitos", icon: "banknote" },
    { href: "/admin/campanas", label: "Campañas", icon: "megaphone" },
    { href: "/admin/revision", label: "Revisión", icon: "shield" },
    { href: "/admin/fraude", label: "Fraude", icon: "flag" },
    { href: "/admin/retiros", label: "Retiros", icon: "wallet" },
    { href: "/admin/ledger", label: "Ledger", icon: "book" },
    { href: "/admin/usuarios", label: "Usuarios", icon: "users" },
  ],
};

/** Destino de "Dinero" en el menú de cuenta (null = no aplica). */
export const MONEY_HREF: Record<Role, string | null> = {
  ADVERTISER: "/anunciante/pagos",
  CLIPPER: "/clipero/billetera",
  ADMIN: null,
};
