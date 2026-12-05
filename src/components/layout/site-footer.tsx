import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export function SiteFooter() {
  return (
    <footer className="bg-ink border-t border-white/[0.07] text-white">
      <div className="mx-auto grid grid-cols-1 max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[2fr_1fr_1fr]">
        <div className="space-y-3">
          <Logo glow />
          <p className="max-w-sm text-sm text-white/55">
            Clipping con vistas verificadas por la API oficial de TikTok. Hecho en El Salvador.
          </p>
        </div>
        <div>
          <p className="mb-3 font-mono text-xs tracking-[0.18em] text-white/40 uppercase">
            Producto
          </p>
          <ul className="space-y-2 text-sm text-white/65">
            <li>
              <Link href="/campanas" className="transition-colors hover:text-white">
                Campañas activas
              </Link>
            </li>
            <li>
              <Link href="/#anunciantes" className="transition-colors hover:text-white">
                Para anunciantes
              </Link>
            </li>
            <li>
              <Link href="/#cliperos" className="transition-colors hover:text-white">
                Para cliperos
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="mb-3 font-mono text-xs tracking-[0.18em] text-white/40 uppercase">Legal</p>
          <ul className="space-y-2 text-sm text-white/65">
            <li>
              <Link href="/legal/terminos" className="transition-colors hover:text-white">
                Términos
              </Link>
            </li>
            <li>
              <Link href="/legal/privacidad" className="transition-colors hover:text-white">
                Privacidad
              </Link>
            </li>
            <li>
              <Link href="/legal/datos-tiktok" className="transition-colors hover:text-white">
                Uso de datos de TikTok
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/[0.07]">
        <p className="mx-auto max-w-6xl px-4 py-5 text-xs text-white/40 sm:px-6">
          © {new Date().getFullYear()} Cliply. Cliply no está afiliado a TikTok.
        </p>
      </div>
    </footer>
  );
}
