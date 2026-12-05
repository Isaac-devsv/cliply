import type { Metadata } from "next";
import Link from "next/link";
import { Mail } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth/guards";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Cómo funciona" };

const STEPS = [
  {
    title: "Verifica tu identidad",
    body: "Un trámite único con tu DUI o pasaporte y una selfie. Es obligatorio para fondear campañas y tus datos se guardan cifrados.",
    href: "/anunciante/verificacion",
  },
  {
    title: "Crea la campaña",
    body: "Objetivo, material fuente y un brief que la IA te ayuda a redactar. Defines presupuesto, CPM y tope por clip.",
    href: "/anunciante/campanas/nueva",
  },
  {
    title: "Fondea por transferencia",
    body: "Subes el comprobante y el equipo lo confirma. El dinero queda en garantía: solo se usa para pagar vistas verificadas.",
  },
  {
    title: "Los cliperos publican",
    body: "Cada clip lo revisa una persona antes de contar vistas. En campañas confidenciales, tú decides quién participa.",
    href: "/anunciante/postulaciones",
  },
  {
    title: "Pagas solo vistas verificadas",
    body: "Medimos con la API oficial de TikTok. Lo que no se use vuelve a tu saldo al cerrar la campaña.",
    href: "/anunciante/clips",
  },
];

const FAQ = [
  {
    q: "¿Qué es una campaña confidencial?",
    a: "Los cliperos ven solo un título y una descripción generales. Para ver la marca, el material y el brief deben postularse; tú revisas su perfil y los admites o no.",
  },
  {
    q: "¿Puedo pausar o cancelar?",
    a: "Sí. Al cancelar una campaña activa, el saldo sin usar vuelve a tu saldo en Cliply en el mismo momento.",
  },
  {
    q: "¿Cómo evitan las vistas falsas?",
    a: "Solo contamos vistas que entrega TikTok por su API oficial, retenemos cada ganancia 7 días y un sistema antifraude revisa picos anormales antes de pagar.",
  },
  {
    q: "¿Aceptan campañas de gobierno o políticas?",
    a: "Solo de cuentas verificadas por el equipo. Las campañas políticas tienen revisión humana reforzada y deben cumplir la ley electoral y las reglas de TikTok.",
  },
];

export default async function AyudaPage() {
  await requireRole("ADVERTISER");
  return (
    <div className="max-w-3xl space-y-8">
      <PageHeader title="Cómo funciona" description="Tu primera campaña en Cliply, paso a paso." />
      <ol className="space-y-3">
        {STEPS.map((s, i) => (
          <li key={s.title} className="border-border bg-card flex gap-4 rounded-2xl border p-4">
            <span className="bg-brand text-brand-foreground grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold">
              {i + 1}
            </span>
            <div>
              <p className="font-semibold">
                {s.href ? (
                  <Link href={s.href} className="underline-offset-4 hover:underline">
                    {s.title}
                  </Link>
                ) : (
                  s.title
                )}
              </p>
              <p className="text-muted-foreground text-sm">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <section aria-labelledby="faq-title" className="space-y-3">
        <h2 id="faq-title" className="text-lg font-semibold">
          Preguntas frecuentes
        </h2>
        {FAQ.map((f) => (
          <details key={f.q} className="border-border bg-card group rounded-2xl border p-4">
            <summary className="cursor-pointer font-medium">{f.q}</summary>
            <p className="text-muted-foreground mt-2 text-sm">{f.a}</p>
          </details>
        ))}
      </section>
      <section className="border-border bg-card flex flex-col gap-3 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold">¿Necesitas ayuda?</p>
          <p className="text-muted-foreground text-sm">
            Durante la beta te atendemos directamente. Escríbenos y te respondemos el mismo día.
          </p>
        </div>
        <a
          href={`mailto:${env.SUPPORT_EMAIL}`}
          className="border-border hover:bg-muted inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium"
        >
          <Mail className="size-4" aria-hidden="true" /> {env.SUPPORT_EMAIL}
        </a>
      </section>
    </div>
  );
}
