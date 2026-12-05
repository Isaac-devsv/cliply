import Link from "next/link";
import { betaMode } from "@/lib/env";
import {
  ArrowRight,
  BadgeCheck,
  Bot,
  Clapperboard,
  Landmark,
  Lock,
  Megaphone,
  ScanEye,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Undo2,
  Wallet,
} from "lucide-react";
import { HeroVisual } from "@/components/landing/hero-visual";
import { ReachSimulator } from "@/components/landing/reach-simulator";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";

const STEPS = [
  {
    title: "El anunciante lanza su campaña",
    body: "Sube su material, define cuánto paga por mil vistas y deposita el presupuesto. Cliply lo guarda en garantía.",
    icon: Megaphone,
  },
  {
    title: "Los cliperos crean y publican",
    body: "Hacen clips originales con ese material y los suben a su propio TikTok, con la etiqueta de contenido pagado activada.",
    icon: Clapperboard,
  },
  {
    title: "Cliply verifica las vistas",
    body: "Contamos las vistas con la API oficial de TikTok, nunca con estimaciones. La IA y un humano revisan cada clip.",
    icon: ScanEye,
  },
  {
    title: "Se paga solo lo verificado",
    body: "El anunciante paga por vistas reales. El clipero cobra a su billetera tras 7 días de retención antifraude.",
    icon: Wallet,
  },
];

const FAQ = [
  {
    q: "¿Cómo sé que las vistas son reales?",
    a: "Cliply lee las vistas directamente de la API oficial de TikTok, con permiso del clipero. No usamos scraping ni estimaciones. Además aplicamos reglas antifraude y retenemos las ganancias 7 días antes de liberarlas.",
  },
  {
    q: "¿Qué pasa con el presupuesto que no se gasta?",
    a: "Tu dinero queda en garantía (escrow) mientras la campaña está activa. Al terminar o cancelar la campaña, el saldo no usado vuelve a tu cuenta.",
  },
  {
    q: "¿Cuánto gana un clipero?",
    a: "El 75 % de lo que paga el anunciante por cada mil vistas verificadas. Si una campaña paga $2.00 por mil vistas, el clipero gana $1.50 por cada mil.",
  },
  {
    q: "¿Cuándo y cómo retiro mi dinero?",
    a: "Las ganancias pasan a disponible después de 7 días. Desde $20 puedes solicitar un retiro por transferencia bancaria o billetera móvil.",
  },
  {
    q: "¿Necesito muchos seguidores para ser clipero?",
    a: "No necesariamente. Cada campaña define su mínimo de seguidores; muchas aceptan cuentas pequeñas con buen contenido.",
  },
  {
    q: "¿Aceptan campañas políticas?",
    a: "No. Las reglas de TikTok prohíben pagar a creadores por contenido político o electoral, así que Cliply no acepta ese tipo de campañas y la moderación bloquea esos clips.",
  },
  {
    q: "¿Tengo que marcar el video como publicidad?",
    a: "Sí. Al enviar un clip confirmas que activaste la etiqueta de contenido de marca o pagado en TikTok. Es obligatorio y protege tu cuenta.",
  },
];

export default function LandingPage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-12 pb-20 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-20 lg:pb-28">
          <div className="space-y-7">
            <p className="border-border bg-card inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium">
              <span className="bg-brand size-2 rounded-full" aria-hidden="true" />
              Clipping verificado, desde El Salvador
            </p>
            <h1 className="text-[2.6rem] leading-[1.05] font-extrabold sm:text-6xl lg:text-7xl">
              Paga solo por{" "}
              <span className="bg-brand text-brand-foreground [box-decoration-break:clone] px-2">
                vistas verificadas
              </span>
            </h1>
            <p className="text-muted-foreground max-w-xl text-lg">
              Cliply conecta a marcas, streamers y podcasters con cliperos que convierten su
              contenido en clips para TikTok. Las vistas se verifican con la API oficial y el dinero
              queda en garantía hasta que se ganan.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild className="h-12 px-6 text-base">
                <Link href="/beta">
                  {betaMode ? "Prueba la beta" : "Lanzar una campaña"} <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-12 px-6 text-base">
                <Link href="/beta">Quiero ganar como clipero</Link>
              </Button>
            </div>
            <ul className="text-muted-foreground flex flex-wrap gap-x-6 gap-y-2 text-sm">
              <li className="flex items-center gap-1.5">
                <ShieldCheck className="text-success size-4" /> API oficial de TikTok
              </li>
              <li className="flex items-center gap-1.5">
                <Lock className="text-success size-4" /> Presupuesto en garantía
              </li>
              <li className="flex items-center gap-1.5">
                <Undo2 className="text-success size-4" /> Reembolso del sobrante
              </li>
            </ul>
          </div>
          <HeroVisual />
        </div>
      </section>

      {/* Cómo funciona */}
      <section
        id="como-funciona"
        className="border-border/60 bg-secondary/50 scroll-mt-20 border-y"
      >
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="max-w-2xl text-3xl font-bold sm:text-4xl">Cómo funciona</h2>
          <p className="text-muted-foreground mt-3 max-w-2xl">
            Cuatro pasos, sin intermediarios opacos. Cada centavo queda registrado.
          </p>
          <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="border-border bg-card relative rounded-2xl border p-6">
                <span className="font-heading text-muted-foreground text-sm font-bold">
                  0{i + 1}
                </span>
                <s.icon className="mt-4 size-7" aria-hidden="true" />
                <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                <p className="text-muted-foreground mt-2 text-sm">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Anunciantes */}
      <section id="anunciantes" className="scroll-mt-20">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-muted-foreground text-sm font-semibold tracking-wide uppercase">
              Para anunciantes
            </p>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">
              Tu contenido, en cientos de cuentas. Tu dinero, protegido.
            </h2>
            <p className="text-muted-foreground mt-4">
              Streamers, podcasters, artistas, marcas y PYMES salvadoreñas usan Cliply para
              multiplicar su alcance sin pagar por impresiones infladas.
            </p>
            <Button asChild className="mt-8 h-12 px-6 text-base">
              <Link href="/beta">
                {betaMode ? "Solicitar acceso como anunciante" : "Crear mi primera campaña"}
              </Link>
            </Button>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {[
              {
                icon: BadgeCheck,
                t: "Pago por resultado",
                d: "Defines tu CPM. Solo se cobra lo verificado por TikTok.",
              },
              {
                icon: Landmark,
                t: "Presupuesto en garantía",
                d: "Depositas por transferencia y el sobrante vuelve a ti.",
              },
              {
                icon: Sparkles,
                t: "Brief con IA",
                d: "Te sugerimos ganchos, tono, hashtags y un CPM adecuado.",
              },
              {
                icon: Bot,
                t: "Moderación doble",
                d: "La IA revisa cada clip y un humano lo aprueba antes de pagar.",
              },
            ].map((f) => (
              <li key={f.t} className="border-border bg-card rounded-2xl border p-5">
                <f.icon className="size-6" aria-hidden="true" />
                <h3 className="mt-3 font-semibold">{f.t}</h3>
                <p className="text-muted-foreground mt-1 text-sm">{f.d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Cliperos */}
      <section id="cliperos" className="bg-primary text-primary-foreground scroll-mt-20">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:items-center">
          <ul className="order-2 grid gap-4 sm:grid-cols-2 lg:order-1">
            {[
              {
                icon: Wallet,
                t: "75 % para ti",
                d: "Ganas la mayor parte de cada mil vistas verificadas.",
              },
              {
                icon: Smartphone,
                t: "Todo desde el celular",
                d: "Explora campañas, envía tu enlace y revisa tus vistas.",
              },
              {
                icon: ShieldCheck,
                t: "Conexión oficial",
                d: "Conectas tu TikTok con el login oficial. Nunca pedimos tu contraseña.",
              },
              {
                icon: Landmark,
                t: "Retira desde $20",
                d: "Por transferencia bancaria o billetera móvil.",
              },
            ].map((f) => (
              <li key={f.t} className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <f.icon className="text-brand size-6" aria-hidden="true" />
                <h3 className="mt-3 font-semibold">{f.t}</h3>
                <p className="text-primary-foreground/70 mt-1 text-sm">{f.d}</p>
              </li>
            ))}
          </ul>
          <div className="order-1 lg:order-2">
            <p className="text-brand text-sm font-semibold tracking-wide uppercase">
              Para cliperos
            </p>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">
              Convierte tu talento para editar en ingresos.
            </h2>
            <p className="text-primary-foreground/70 mt-4">
              Elige campañas que te gusten, crea clips originales y cobra por las vistas que logras.
              Sin negociar con nadie y con reglas claras.
            </p>
            <Button asChild variant="secondary" className="mt-8 h-12 px-6 text-base">
              <Link href="/beta">
                {betaMode ? "Solicitar acceso como clipero" : "Empezar como clipero"}
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Simulador */}
      <section id="simulador" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <h2 className="text-3xl font-bold sm:text-4xl">Calcula tu alcance</h2>
          <p className="text-muted-foreground mt-3 mb-10 max-w-2xl">
            Mueve el presupuesto y el CPM para ver cuántas vistas verificadas puedes conseguir.
          </p>
          <ReachSimulator />
        </div>
      </section>

      {/* FAQ */}
      <section id="preguntas" className="border-border/60 bg-secondary/50 scroll-mt-20 border-t">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_2fr]">
          <div>
            <h2 className="text-3xl font-bold sm:text-4xl">Preguntas frecuentes</h2>
            <p className="text-muted-foreground mt-3">
              ¿Tienes otra duda? Escríbenos desde tu panel.
            </p>
          </div>
          <Accordion type="single" collapsible className="w-full">
            {FAQ.map((f, i) => (
              <AccordionItem key={f.q} value={`q${i}`}>
                <AccordionTrigger className="text-left text-base">{f.q}</AccordionTrigger>
                <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* CTA final */}
      <section>
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="bg-brand text-brand-foreground flex flex-col items-start gap-6 rounded-3xl p-8 sm:p-12 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-3xl font-bold sm:text-4xl">
                {betaMode ? "La beta está abierta. Súmate." : "Empieza hoy. Es gratis registrarse."}
              </h2>
              <p className="text-brand-foreground/80 mt-2 max-w-xl">
                {betaMode
                  ? "Estamos admitiendo a los primeros cliperos y anunciantes de El Salvador. Cuéntanos de ti en un minuto."
                  : "Crea tu cuenta con tu correo en menos de un minuto."}
              </p>
            </div>
            <Button asChild className="h-12 px-6 text-base">
              <Link href="/beta">
                {betaMode ? "Prueba la beta" : "Crear cuenta"} <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
