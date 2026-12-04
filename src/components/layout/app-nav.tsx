"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Banknote,
  BookOpen,
  Clapperboard,
  Compass,
  Flag,
  Home,
  Megaphone,
  Plus,
  ShieldCheck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { NavIcon, NavItem } from "./nav-config";

const ICONS: Record<NavIcon, LucideIcon> = {
  home: Home,
  megaphone: Megaphone,
  plus: Plus,
  compass: Compass,
  clapperboard: Clapperboard,
  wallet: Wallet,
  banknote: Banknote,
  shield: ShieldCheck,
  flag: Flag,
  book: BookOpen,
  users: Users,
};

function matches(pathname: string, href: string, items: NavItem[]) {
  if (pathname === href) return true;
  // El ítem raíz ("/clipero") solo está activo en su ruta exacta.
  const isRoot = items[0]?.href === href;
  return !isRoot && pathname.startsWith(`${href}/`);
}

/** Activo = el ítem más específico que coincide (así /campanas/nueva no marca también /campanas). */
function isActive(pathname: string, href: string, items: NavItem[]) {
  if (!matches(pathname, href, items)) return false;
  return !items.some((i) => i.href.length > href.length && matches(pathname, i.href, items));
}

export function SideNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Panel" className="flex flex-col gap-1">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(pathname, item.href, items);
        if (item.soon) {
          return (
            <span
              key={item.href}
              aria-disabled="true"
              className="text-muted-foreground/60 flex items-center gap-3 rounded-lg px-3 py-2 text-sm"
            >
              <Icon className="size-4" />
              {item.label}
              <span className="bg-muted ml-auto rounded-full px-2 py-0.5 text-[10px] font-medium tracking-wide uppercase">
                Pronto
              </span>
            </span>
          );
        }
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
              active
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Barra inferior para celular: máximo 5 destinos. */
export function BottomNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const visible = items.slice(0, 5);
  return (
    <nav
      aria-label="Panel"
      className="border-border bg-background/95 fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul
        className="grid"
        style={{ gridTemplateColumns: `repeat(${visible.length}, minmax(0, 1fr))` }}
      >
        {visible.map((item) => {
          const Icon = ICONS[item.icon];
          const active = isActive(pathname, item.href, items);
          const content = (
            <>
              <Icon className="size-5" />
              <span className="text-[11px] leading-none">{item.label}</span>
            </>
          );
          return (
            <li key={item.href}>
              {item.soon ? (
                <span
                  aria-disabled="true"
                  title="Pronto"
                  className="text-muted-foreground/50 flex h-16 flex-col items-center justify-center gap-1"
                >
                  {content}
                </span>
              ) : (
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-16 flex-col items-center justify-center gap-1",
                    active ? "text-foreground font-semibold" : "text-muted-foreground",
                  )}
                >
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
