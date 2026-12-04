import type { Role, User } from "@prisma/client";
import { Logo } from "@/components/brand/logo";
import { ROLE_HOME } from "@/lib/auth/roles";
import { BottomNav, SideNav } from "./app-nav";
import { NAV } from "./nav-config";
import { RoleSwitcher } from "./role-switcher";
import { UserMenu } from "./user-menu";

/** Layout de los paneles (anunciante, clipero, admin). Mobile-first con barra inferior. */
export function AppShell({
  user,
  role,
  children,
}: {
  user: User;
  role: Role;
  children: React.ReactNode;
}) {
  const items = NAV[role];
  const canAddRole = !(user.roles.includes("ADVERTISER") && user.roles.includes("CLIPPER"));

  return (
    <div className="bg-background min-h-dvh">
      <a
        href="#contenido"
        className="focus:bg-primary focus:text-primary-foreground sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:px-3 focus:py-2"
      >
        Saltar al contenido
      </a>
      <header className="border-border/60 bg-background/90 sticky top-0 z-30 border-b backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo href={ROLE_HOME[role]} className="text-lg" />
            <RoleSwitcher roles={user.roles} active={role} />
          </div>
          <UserMenu name={user.name} email={user.email} canAddRole={canAddRole} />
        </div>
      </header>
      <div className="mx-auto flex max-w-6xl gap-8 px-4 sm:px-6">
        <aside className="sticky top-14 hidden h-[calc(100dvh-3.5rem)] w-56 shrink-0 py-6 md:block">
          <SideNav items={items} />
        </aside>
        <main id="contenido" className="min-w-0 flex-1 pt-6 pb-24 md:pb-10">
          {children}
        </main>
      </div>
      <BottomNav items={items} />
    </div>
  );
}
