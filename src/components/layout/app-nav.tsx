"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Banknote,
  Bell,
  GraduationCap,
  IdCard,
  BookOpen,
  Clapperboard,
  Compass,
  Flag,
  CircleHelp,
  Home,
  Inbox,
  ReceiptText,
  UserCheck,
  Menu,
  Megaphone,
  MessagesSquare,
  Plus,
  ShieldCheck,
  Users,
  Wallet,
  Hash,
  LifeBuoy,
  type LucideIcon,
} from "lucide-react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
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
  inbox: Inbox,
  receipt: ReceiptText,
  help: CircleHelp,
  userCheck: UserCheck,
  messages: MessagesSquare,
  bell: Bell,
  graduation: GraduationCap,
  idCard: IdCard,
  hash: Hash,
  lifebuoy: LifeBuoy,
};

/** Contadores por destino (p. ej. mensajes sin leer). */
export type NavBadges = Partial<Record<string, number>>;

function Badge({ count, className }: { count?: number; className?: string }) {
  if (!count) return null;
  return (
    <span
      className={cn(
        "bg-brand text-brand-foreground rounded-full px-1.5 text-[10px] leading-4 font-semibold tabular-nums",
        className,
      )}
    >
      {count > 99 ? "99+" : count}
      <span className="sr-only"> sin leer</span>
    </span>
  );
}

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

export function SideNav({ items, badges = {} }: { items: NavItem[]; badges?: NavBadges }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Panel" className="flex flex-col gap-1">
      {items.map((item, i) => {
        const Icon = ICONS[item.icon];
        const active = isActive(pathname, item.href, items);
        const heading =
          item.section && item.section !== items[i - 1]?.section ? (
            <p
              key={`s-${item.section}`}
              className="text-muted-foreground/80 mt-3 mb-1 px-3 text-[10px] font-semibold tracking-wider uppercase first:mt-0"
            >
              {item.section}
            </p>
          ) : null;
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
        return [
          heading,
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground [&>svg]:text-brand font-medium shadow-[inset_2px_0_0_var(--brand)]"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon className="size-4" />
            {item.label}
            <Badge count={badges[item.href]} className="ml-auto" />
          </Link>,
        ];
      })}
    </nav>
  );
}

/** Barra inferior para celular: máximo 5 destinos. */
export function BottomNav({ items, badges = {} }: { items: NavItem[]; badges?: NavBadges }) {
  const pathname = usePathname();
  const overflow = items.length > 5;
  const visible = overflow ? items.slice(0, 4) : items;
  const rest = overflow ? items.slice(4) : [];
  const restActive = rest.some((i) => isActive(pathname, i.href, items));
  const columns = visible.length + (overflow ? 1 : 0);
  return (
    <nav
      aria-label="Panel"
      className="border-border bg-background/95 fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {visible.map((item) => {
          const Icon = ICONS[item.icon];
          const active = isActive(pathname, item.href, items);
          const content = (
            <>
              <span className="relative">
                <Icon className="size-5" />
                <Badge count={badges[item.href]} className="absolute -top-1.5 -right-3" />
              </span>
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
        {overflow && (
          <li>
            <Sheet>
              <SheetTrigger
                className={cn(
                  "flex h-16 w-full flex-col items-center justify-center gap-1",
                  restActive ? "text-foreground font-semibold" : "text-muted-foreground",
                )}
              >
                <Menu className="size-5" />
                <span className="text-[11px] leading-none">Más</span>
              </SheetTrigger>
              <SheetContent side="bottom" className="pb-[env(safe-area-inset-bottom)]">
                <SheetHeader>
                  <SheetTitle>Más secciones</SheetTitle>
                </SheetHeader>
                <ul className="grid gap-1 px-4 pb-4">
                  {rest.map((item) => {
                    const Icon = ICONS[item.icon];
                    const active = isActive(pathname, item.href, items);
                    return (
                      <li key={item.href}>
                        <SheetClose asChild>
                          <Link
                            href={item.href}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "flex items-center gap-3 rounded-lg px-3 py-3 text-sm",
                              active ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                            )}
                          >
                            <Icon className="size-4" />
                            {item.label}
                            <Badge count={badges[item.href]} className="ml-auto" />
                          </Link>
                        </SheetClose>
                      </li>
                    );
                  })}
                </ul>
              </SheetContent>
            </Sheet>
          </li>
        )}
      </ul>
    </nav>
  );
}
