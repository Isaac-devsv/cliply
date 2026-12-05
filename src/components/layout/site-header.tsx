import Link from "next/link";
import { betaMode } from "@/lib/env";
import { Menu } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { getCurrentUser } from "@/lib/auth/guards";
import { homeFor } from "@/lib/auth/roles";

const links = [
  { href: "/#como-funciona", label: "Cómo funciona" },
  { href: "/#anunciantes", label: "Anunciantes" },
  { href: "/#cliperos", label: "Cliperos" },
  { href: "/campanas", label: "Campañas" },
  { href: "/#preguntas", label: "Preguntas" },
];

export async function SiteHeader() {
  const user = await getCurrentUser();
  const cta = user
    ? { href: homeFor(user.roles), label: "Ir a mi panel" }
    : { href: "/beta", label: betaMode ? "Prueba la beta" : "Crear cuenta" };

  return (
    <header className="bg-ink supports-[backdrop-filter]:bg-ink/95 sticky top-0 z-40 border-b border-white/[0.07] text-white backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo glow />
        <nav aria-label="Principal" className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-full px-3.5 py-2 text-sm text-white/65 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {!user && (
            <Button
              asChild
              variant="ghost"
              className="hidden h-10 px-4 text-white/80 hover:bg-white/[0.08] hover:text-white sm:inline-flex"
            >
              <Link href="/ingresar">Ingresar</Link>
            </Button>
          )}
          <Button asChild variant="brand" className="h-10 px-5">
            <Link href={cta.href}>{cta.label}</Link>
          </Button>
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon-lg"
                className="text-white hover:bg-white/[0.08] hover:text-white md:hidden"
                aria-label="Abrir menú"
              >
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetHeader>
                <SheetTitle>Menú</SheetTitle>
              </SheetHeader>
              <nav aria-label="Menú móvil" className="flex flex-col gap-1 px-4">
                {links.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    className="hover:bg-muted rounded-md px-3 py-3 text-base"
                  >
                    {l.label}
                  </Link>
                ))}
                {!user && (
                  <Link href="/ingresar" className="hover:bg-muted rounded-md px-3 py-3 text-base">
                    Ingresar
                  </Link>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
