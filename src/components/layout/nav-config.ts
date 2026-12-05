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
  | "users"
  | "inbox"
  | "receipt"
  | "help"
  | "userCheck"
  | "messages"
  | "bell"
  | "graduation"
  | "idCard"
  | "hash"
  | "lifebuoy";

export type NavItem = {
  href: string;
  label: string;
  icon: NavIcon;
  /** Pantalla aún no construida: se muestra deshabilitada con la etiqueta "Pronto". */
  soon?: boolean;
  /** Encabezado de grupo en la barra lateral (se muestra cuando cambia). */
  section?: string;
};

export const NAV: Record<Role, NavItem[]> = {
  ADVERTISER: [
    { href: "/anunciante", label: "Inicio", icon: "home", section: "Principal" },
    { href: "/anunciante/campanas", label: "Campañas", icon: "megaphone", section: "Trabajo" },
    { href: "/anunciante/clips", label: "Clips", icon: "clapperboard", section: "Trabajo" },
    {
      href: "/anunciante/postulaciones",
      label: "Postulaciones",
      icon: "userCheck",
      section: "Trabajo",
    },
    {
      href: "/anunciante/campanas/nueva",
      label: "Nueva campaña",
      icon: "plus",
      section: "Trabajo",
    },
    {
      href: "/anunciante/mensajes",
      label: "Mensajes",
      icon: "messages",
      section: "Comunidad",
    },
    {
      href: "/anunciante/comunidad",
      label: "Chats de campaña",
      icon: "hash",
      section: "Comunidad",
    },
    { href: "/anunciante/anuncios", label: "Anuncios", icon: "bell", section: "Comunidad" },
    { href: "/anunciante/pagos", label: "Pagos", icon: "banknote", section: "Dinero" },
    {
      href: "/anunciante/verificacion",
      label: "Verificación",
      icon: "idCard",
      section: "Dinero",
    },
    { href: "/anunciante/ayuda", label: "Cómo funciona", icon: "help", section: "Soporte" },
    { href: "/anunciante/soporte", label: "Soporte", icon: "lifebuoy", section: "Soporte" },
  ],
  CLIPPER: [
    { href: "/clipero", label: "Inicio", icon: "home", section: "Principal" },
    { href: "/clipero/campanas", label: "Explorar", icon: "compass", section: "Trabajo" },
    { href: "/clipero/clips", label: "Mis clips", icon: "clapperboard", section: "Trabajo" },
    { href: "/clipero/billetera", label: "Dinero", icon: "wallet", section: "Dinero" },
    { href: "/clipero/comunidad", label: "Comunidad", icon: "hash", section: "Comunidad" },
    { href: "/clipero/mensajes", label: "Mensajes", icon: "messages", section: "Comunidad" },
    { href: "/clipero/anuncios", label: "Anuncios", icon: "bell", section: "Comunidad" },
    {
      href: "/clipero/aprende",
      label: "Aprende a clipear",
      icon: "graduation",
      section: "Aprende",
    },
    { href: "/clipero/soporte", label: "Soporte", icon: "lifebuoy", section: "Soporte" },
  ],
  ADMIN: [
    { href: "/admin", label: "Inicio", icon: "home", section: "Principal" },
    { href: "/admin/solicitudes", label: "Solicitudes", icon: "inbox", section: "Principal" },
    { href: "/admin/depositos", label: "Depósitos", icon: "banknote", section: "Operación" },
    { href: "/admin/campanas", label: "Campañas", icon: "megaphone", section: "Operación" },
    { href: "/admin/revision", label: "Revisión", icon: "shield", section: "Operación" },
    { href: "/admin/fraude", label: "Fraude", icon: "flag", section: "Operación" },
    { href: "/admin/retiros", label: "Retiros", icon: "wallet", section: "Dinero" },
    { href: "/admin/ledger", label: "Ledger", icon: "book", section: "Dinero" },
    { href: "/admin/usuarios", label: "Usuarios", icon: "users", section: "Personas" },
    {
      href: "/admin/verificaciones",
      label: "Verificaciones",
      icon: "idCard",
      section: "Personas",
    },
    { href: "/admin/anuncios", label: "Anuncios", icon: "bell", section: "Personas" },
    { href: "/admin/comunidad", label: "Comunidad", icon: "hash", section: "Personas" },
    { href: "/admin/soporte", label: "Soporte", icon: "lifebuoy", section: "Personas" },
  ],
};

/** Destino de "Dinero" en el menú de cuenta (null = no aplica). */
export const MONEY_HREF: Record<Role, string | null> = {
  ADVERTISER: "/anunciante/pagos",
  CLIPPER: "/clipero/billetera",
  ADMIN: null,
};
