import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export function SiteFooter() {
  return (
    <footer className="border-border/60 bg-secondary/40 border-t">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[2fr_1fr_1fr]">
        <div className="space-y-3">
          <Logo />
          <p className="text-muted-foreground max-w-sm text-sm">
            Clipping con vistas verificadas por la API oficial de TikTok. Hecho en El Salvador.
          </p>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold">Producto</p>
          <ul className="text-muted-foreground space-y-2 text-sm">
            <li>
              <Link href="/campanas" className="hover:text-foreground">
                Campañas activas
              </Link>
            </li>
            <li>
              <Link href="/#anunciantes" className="hover:text-foreground">
                Para anunciantes
              </Link>
            </li>
            <li>
              <Link href="/#cliperos" className="hover:text-foreground">
                Para cliperos
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold">Legal</p>
          <ul className="text-muted-foreground space-y-2 text-sm">
            <li>
              <Link href="/legal/terminos" className="hover:text-foreground">
                Términos
              </Link>
            </li>
            <li>
              <Link href="/legal/privacidad" className="hover:text-foreground">
                Privacidad
              </Link>
            </li>
            <li>
              <Link href="/legal/datos-tiktok" className="hover:text-foreground">
                Uso de datos de TikTok
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-border/60 border-t">
        <p className="text-muted-foreground mx-auto max-w-6xl px-4 py-5 text-xs sm:px-6">
          © {new Date().getFullYear()} Cliply. Cliply no está afiliado a TikTok.
        </p>
      </div>
    </footer>
  );
}
