import Image from "next/image";
import Link from "next/link";
import { betaMode } from "@/lib/env";
import {
  ArrowRight,
  BadgeCheck,
  Bot,
  Clapperboard,
  Hash,
  Landmark,
  Lock,
  UserPlus,
  Megaphone,
  ScanEye,
  ShieldCheck,
  Sparkles,
  Undo2,
  Wallet,
} from "lucide-react";
import { ClipWall } from "@/components/landing/clip-wall";
import { CampaignsMock, EarningsMock, SubmitMock } from "@/components/landing/product-mocks";
import { TopClippers } from "@/components/landing/top-clippers";
import { ReachSimulator } from "@/components/landing/reach-simulator";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";

/** El ranking de la portada se recalcula como máximo cada hora. */
export const revalidate = 3600;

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
    q: "¿Qué necesito para operar en Cliply?",
    a: "Solo verificar tu identidad una vez, con tu DUI o pasaporte y una selfie. Los cliperos la necesitan antes de su primer retiro y los anunciantes antes de fondear una campaña. No pedimos datos fiscales.",
  },
  {
    q: "¿Cómo pido ayuda si algo falla?",
    a: "Desde tu panel, en Soporte, abres un ticket con la categoría, el detalle y una captura si hace falta. El equipo de Cliply te responde en el mismo ticket.",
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

const FEATURES = [
  {
    pill: "Explora campañas",
    icon: Megaphone,
    title: "Elige lo que quieres clipear.",
    body: "Cada campaña te dice cuánto paga por mil vistas, el tope por clip y qué busca el anunciante. Tú decides en cuáles participar.",
    points: [
      "Pago por mil vistas y reglas visibles antes de empezar",
      "Campañas confidenciales: te postulas y el anunciante te admite",
      "Te avisamos por correo y en la comunidad cuando hay una nueva",
    ],
    Mock: CampaignsMock,
  },
  {
    pill: "Sube tus clips",
    icon: Clapperboard,
    title: "Publica en tu TikTok y pega el enlace.",
    body: "Creas el clip, lo publicas en tu cuenta con la etiqueta de contenido pagado y lo envías a revisión desde el celular.",
    points: [
      "Conectas TikTok con el login oficial, sin contraseñas",
      "La IA y una persona revisan cada clip",
      "Ves en qué estado está cada envío",
    ],
    Mock: SubmitMock,
  },
  {
    pill: "Tus ganancias claras",
    icon: Wallet,
    title: "Cada vista verificada, en tu billetera.",
    body: "Ganas el 75 % de lo que paga el anunciante. Ves lo disponible, lo que está en retención y tus vistas por día.",
    points: [
      "Retención antifraude de 7 días, luego queda disponible",
      "Retiros desde $20 por transferencia o billetera móvil",
      "Verificas tu identidad una sola vez antes del primer retiro",
    ],
    Mock: EarningsMock,
  },
];

const COMMUNITY = [
  {
    emoji: "📢",
    title: "Anuncios de campaña",
    body: "Cada campaña nueva se anuncia aquí apenas se activa, también las confidenciales.",
  },
  {
    emoji: "💬",
    title: "Chat general",
    body: "Habla con otros cliperos, comparte ideas y resuelve dudas. Con emojis y GIFs.",
  },
  {
    emoji: "👋",
    title: "Hola, soy nuevo",
    body: "Preséntate y recibe la bienvenida, con la guía para aprender a clipear.",
  },
  {
    emoji: "🎓",
    title: "Mentorías gratuitas",
    body: "Todos los viernes, especialmente pensadas para quienes van empezando.",
  },
];

const START = [
  {
    icon: UserPlus,
    title: "Crea tu cuenta",
    body: "Con tu correo, en menos de un minuto.",
  },
  {
    icon: ShieldCheck,
    title: "Conecta tu TikTok",
    body: "Con el login oficial. Así medimos tus vistas sin pedirte contraseñas.",
  },
  {
    icon: Hash,
    title: "Elige una campaña y publica",
    body: "Crea tu clip, súbelo a tu cuenta y envíanos el enlace. Las vistas verificadas se pagan.",
  },
];

const AUDIENCES = [
  "Streamers",
  "Podcasters",
  "Artistas",
  "Sellos musicales",
  "Marcas",
  "PYMES",
  "Agencias",
  "Influencers",
  "Creadores",
];

/** Encabezado de sección: etiqueta pequeña + título con acento en serif itálica. */
function Eyebrow({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <p
      className={
        dark
          ? "text-brand inline-flex items-center gap-2 font-mono text-xs tracking-[0.18em] uppercase"
          : "text-muted-foreground inline-flex items-center gap-2 font-mono text-xs tracking-[0.18em] uppercase"
      }
    >
      <span className="bg-brand size-1.5 rounded-full" aria-hidden="true" />
      {children}
    </p>
  );
}

export default function LandingPage() {
  return (
    <>
      {/* Hero: titular grande sobre un muro de clips verticales */}
      <section className="bg-ink relative -mt-px overflow-hidden text-white">
        <ClipWall />
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_50%_at_50%_45%,var(--ink)_20%,transparent_75%)]"
          aria-hidden="true"
        />
        <div className="relative mx-auto flex max-w-4xl flex-col items-center px-4 pt-20 pb-24 text-center sm:px-6 lg:pt-32 lg:pb-36">
          <p className="inline-flex items-center gap-2.5 rounded-full border border-white/10 bg-white/[0.06] py-1.5 pr-4 pl-2 text-xs text-white/80">
            <span className="bg-brand animate-pulse-dot size-2 rounded-full" aria-hidden="true" />
            {betaMode ? "Beta privada · El Salvador" : "Clipping verificado, desde El Salvador"}
          </p>
          <h1 className="mt-8 text-[2.9rem] leading-[0.98] font-semibold tracking-[-0.045em] sm:text-7xl lg:text-[5.6rem]">
            Convierte clips en{" "}
            <span className="accent text-brand text-glow pr-1">vistas verificadas.</span>
          </h1>
          <p className="mt-7 max-w-2xl text-lg leading-relaxed text-white/65">
            Cliply conecta a marcas, streamers y podcasters con cliperos que convierten su contenido
            en clips para TikTok. Las vistas se verifican con la API oficial y el dinero queda en
            garantía hasta que se ganan.
          </p>
          <div className="mt-9 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
            <Button asChild variant="brand" className="h-12 px-7 text-base">
              <Link href="/beta">
                {betaMode ? "Prueba la beta" : "Quiero ganar como clipero"} <ArrowRight />
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              className="h-12 border border-white/10 bg-white/[0.06] px-7 text-base text-white hover:bg-white/10 hover:text-white"
            >
              <Link href="#anunciantes">Soy una marca</Link>
            </Button>
          </div>
          <ul className="mt-8 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-white/55">
            <li className="flex items-center gap-1.5">
              <ShieldCheck className="text-brand size-4" /> API oficial de TikTok
            </li>
            <li className="flex items-center gap-1.5">
              <Lock className="text-brand size-4" /> Presupuesto en garantía
            </li>
            <li className="flex items-center gap-1.5">
              <Undo2 className="text-brand size-4" /> Reembolso del sobrante
            </li>
          </ul>
        </div>

        {/* Para quién: cinta en movimiento */}
        <div className="bg-ink relative z-10 border-t border-white/[0.07] py-5">
          <div className="relative flex overflow-hidden">
            {/* Bordes que se desvanecen en el fondo oscuro (sin mask-image: no repinta). */}
            <span
              className="from-ink pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r to-transparent sm:w-32"
              aria-hidden="true"
            />
            <span
              className="from-ink pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l to-transparent sm:w-32"
              aria-hidden="true"
            />
            <ul
              className="animate-marquee flex shrink-0 items-center gap-10 pr-10 will-change-transform"
              aria-label="Para quién es Cliply"
            >
              {[...AUDIENCES, ...AUDIENCES].map((a, i) => (
                <li
                  key={`${a}-${i}`}
                  aria-hidden={i >= AUDIENCES.length}
                  className="font-heading flex items-center gap-10 text-lg font-medium tracking-[-0.03em] whitespace-nowrap text-white/45"
                >
                  {a}
                  <span className="bg-brand/70 size-1.5 rounded-full" aria-hidden="true" />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Manifiesto */}
      <section className="bg-ink text-white">
        <div className="mx-auto max-w-4xl px-4 py-24 text-center sm:px-6 lg:py-28">
          <h2 className="text-3xl font-semibold sm:text-5xl">
            Pagar por impresiones ya no tiene sentido.
          </h2>
          <p className="accent text-brand text-glow mt-3 text-3xl sm:text-5xl">
            Paga por vistas reales.
          </p>
          <p className="mx-auto mt-8 max-w-2xl leading-relaxed text-white/60">
            Tu contenido llega a cientos de cuentas de TikTok gracias a cliperos de El Salvador.
            Cada vista se lee de la API oficial, cada centavo queda registrado y lo que no se gasta
            vuelve a ti.
          </p>
        </div>
      </section>

      {/* Cómo funciona */}
      <section id="como-funciona" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
          <Eyebrow>Cómo funciona</Eyebrow>
          <h2 className="mt-4 max-w-3xl text-4xl font-semibold sm:text-5xl">
            Cuatro pasos, <span className="accent">sin intermediarios opacos.</span>
          </h2>
          <p className="text-muted-foreground mt-4 max-w-2xl">
            Cada centavo queda registrado, de la campaña al retiro.
          </p>
          <ol className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                className="group border-border bg-card relative overflow-hidden rounded-3xl border p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_40px_-20px_rgb(0_0_0/0.25)]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground font-mono text-sm">0{i + 1}</span>
                  <span className="bg-ink text-brand grid size-11 place-items-center rounded-2xl transition-shadow duration-300 group-hover:shadow-[0_0_24px_-4px_var(--brand)]">
                    <s.icon className="size-5" aria-hidden="true" />
                  </span>
                </div>
                <h3 className="mt-10 text-xl font-semibold">{s.title}</h3>
                <p className="text-muted-foreground mt-2 text-sm leading-relaxed">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Cliperos: funciones alternadas con maquetas del panel */}
      <section id="cliperos" className="bg-ink relative scroll-mt-20 overflow-hidden text-white">
        <div
          className="bg-grid pointer-events-none absolute inset-0 opacity-40"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-6xl px-4 py-24 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <Eyebrow dark>Para cliperos</Eyebrow>
            <h2 className="mt-4 text-4xl font-semibold sm:text-5xl">
              Convierte tu talento para editar{" "}
              <span className="accent text-brand text-glow">en ingresos.</span>
            </h2>
            <p className="mt-5 leading-relaxed text-white/60">
              Elige campañas que te gusten, crea clips originales y cobra por las vistas que logras.
              Sin negociar con nadie y con reglas claras.
            </p>
          </div>
          <div className="mt-20 space-y-24">
            {FEATURES.map((f, i) => (
              <div key={f.title} className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
                <div className={i % 2 === 1 ? "lg:order-2" : undefined}>
                  <span className="bg-brand/15 text-brand inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold">
                    <f.icon className="size-3.5" aria-hidden="true" /> {f.pill}
                  </span>
                  <h3 className="mt-4 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
                    {f.title}
                  </h3>
                  <p className="mt-4 max-w-md leading-relaxed text-white/60">{f.body}</p>
                  <ul className="mt-6 space-y-2 text-sm text-white/70">
                    {f.points.map((p) => (
                      <li key={p} className="flex items-start gap-2">
                        <BadgeCheck
                          className="text-brand mt-0.5 size-4 shrink-0"
                          aria-hidden="true"
                        />
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className={i % 2 === 1 ? "lg:order-1" : undefined}>
                  <f.Mock />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Comunidad */}
      <section id="comunidad" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
          <Eyebrow>Comunidad</Eyebrow>
          <h2 className="mt-4 max-w-3xl text-4xl font-semibold sm:text-5xl">
            No clipeas solo. <span className="accent">Aprendes con otros.</span>
          </h2>
          <p className="text-muted-foreground mt-4 max-w-2xl">
            Dentro de Cliply hay una comunidad de cliperos para resolver dudas, compartir lo que
            funciona y enterarte primero de cada campaña nueva.
          </p>
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {COMMUNITY.map((c, i) => (
              <li
                key={c.title}
                className={
                  i === 0
                    ? "bg-aurora relative overflow-hidden rounded-3xl p-6 text-white shadow-xl"
                    : "border-border bg-card rounded-3xl border p-6"
                }
              >
                <span className="text-2xl" aria-hidden="true">
                  {c.emoji}
                </span>
                <h3 className="mt-6 text-lg font-semibold">{c.title}</h3>
                <p
                  className={
                    i === 0 ? "mt-1 text-sm text-white/65" : "text-muted-foreground mt-1 text-sm"
                  }
                >
                  {c.body}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <TopClippers />

      {/* ¿Cómo empezar? */}
      <section id="empezar" className="bg-secondary/60 scroll-mt-20">
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <Eyebrow>Primeros pasos</Eyebrow>
            <h2 className="mt-4 text-4xl font-semibold sm:text-5xl">
              ¿Cómo <span className="accent">empezar?</span>
            </h2>
          </div>
          <ol className="mt-14 grid gap-4 md:grid-cols-3">
            {START.map((s, i) => (
              <li
                key={s.title}
                className="border-border bg-card rounded-3xl border p-6 text-center"
              >
                <span className="bg-ink text-brand mx-auto grid size-14 place-items-center rounded-2xl shadow-[0_0_30px_-8px_var(--brand)]">
                  <s.icon className="size-6" aria-hidden="true" />
                </span>
                <p className="text-muted-foreground mt-6 font-mono text-xs">PASO {i + 1}</p>
                <h3 className="mt-1 text-xl font-semibold">{s.title}</h3>
                <p className="text-muted-foreground mt-2 text-sm leading-relaxed">{s.body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 text-center">
            <Button asChild variant="brand" className="h-12 px-7 text-base">
              <Link href="/beta">
                {betaMode ? "Solicitar acceso como clipero" : "Empezar como clipero"} <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Anunciantes */}
      <section id="anunciantes" className="bg-secondary/60 scroll-mt-20">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-12 px-4 py-24 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div>
            <Eyebrow>Para marcas y creadores</Eyebrow>
            <h2 className="mt-4 text-4xl font-semibold sm:text-5xl">
              ¿Eres una marca? <span className="accent">Tu contenido, en cientos de cuentas.</span>
            </h2>
            <p className="text-muted-foreground mt-5 leading-relaxed">
              Streamers, podcasters, artistas, marcas y PYMES salvadoreñas usan Cliply para
              multiplicar su alcance sin pagar por impresiones infladas.
            </p>
            <Button asChild className="mt-8 h-12 px-7 text-base">
              <Link href="/beta">
                {betaMode ? "Solicitar acceso como anunciante" : "Crear mi primera campaña"}{" "}
                <ArrowRight />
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
            ].map((f, i) => (
              <li
                key={f.t}
                className={
                  i === 0
                    ? "bg-aurora relative overflow-hidden rounded-3xl p-6 text-white shadow-xl"
                    : "border-border bg-card rounded-3xl border p-6"
                }
              >
                <f.icon className={i === 0 ? "text-brand size-6" : "size-6"} aria-hidden="true" />
                <h3 className="mt-8 text-lg font-semibold">{f.t}</h3>
                <p
                  className={
                    i === 0 ? "mt-1 text-sm text-white/65" : "text-muted-foreground mt-1 text-sm"
                  }
                >
                  {f.d}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Simulador */}
      <section id="simulador" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
          <Eyebrow>Simulador</Eyebrow>
          <h2 className="mt-4 text-4xl font-semibold sm:text-5xl">
            Calcula tu <span className="accent">alcance.</span>
          </h2>
          <p className="text-muted-foreground mt-4 mb-12 max-w-2xl">
            Mueve el presupuesto y el CPM para ver cuántas vistas verificadas puedes conseguir.
          </p>
          <ReachSimulator />
        </div>
      </section>

      {/* FAQ */}
      <section id="preguntas" className="bg-secondary/60 scroll-mt-20">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 py-24 sm:px-6 lg:grid-cols-[1fr_2fr]">
          <div>
            <Eyebrow>Preguntas</Eyebrow>
            <h2 className="mt-4 text-4xl font-semibold sm:text-5xl">
              Preguntas <span className="accent">frecuentes.</span>
            </h2>
            <p className="text-muted-foreground mt-4">
              ¿Tienes otra duda? Abre un ticket de soporte desde tu panel.
            </p>
          </div>
          <Accordion type="single" collapsible className="w-full">
            {FAQ.map((f, i) => (
              <AccordionItem key={f.q} value={`q${i}`}>
                <AccordionTrigger className="py-5 text-left text-base font-medium">
                  {f.q}
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground leading-relaxed">
                  {f.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* CTA final */}
      <section>
        <div className="mx-auto max-w-6xl px-4 py-24 sm:px-6">
          <div className="bg-aurora relative isolate overflow-hidden rounded-[2rem] p-8 text-white sm:p-14">
            <div
              className="bg-grid pointer-events-none absolute inset-0 -z-10"
              aria-hidden="true"
            />
            <Image
              src="/brand/cliply-icon-3d.webp"
              alt=""
              width={1254}
              height={1254}
              sizes="360px"
              className="pointer-events-none absolute -right-10 -bottom-16 -z-10 hidden w-[360px] [mask-image:radial-gradient(closest-side,black_62%,transparent_100%)] opacity-90 mix-blend-screen lg:block"
            />
            <div className="max-w-xl">
              <h2 className="text-4xl font-semibold sm:text-5xl">
                {betaMode ? (
                  <>
                    La beta está abierta.{" "}
                    <span className="accent text-brand text-glow">Súmate.</span>
                  </>
                ) : (
                  <>
                    Empieza hoy.{" "}
                    <span className="accent text-brand text-glow">Es gratis registrarse.</span>
                  </>
                )}
              </h2>
              <p className="mt-4 text-white/65">
                {betaMode
                  ? "Estamos admitiendo a los primeros cliperos y anunciantes de El Salvador. Cuéntanos de ti en un minuto."
                  : "Crea tu cuenta con tu correo en menos de un minuto."}
              </p>
              <Button asChild variant="brand" className="mt-8 h-12 px-7 text-base">
                <Link href="/beta">
                  {betaMode ? "Prueba la beta" : "Crear cuenta"} <ArrowRight />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
