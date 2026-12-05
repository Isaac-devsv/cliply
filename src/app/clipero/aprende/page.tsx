import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Clock, GraduationCap } from "lucide-react";
import { AcademyProgress, LessonDoneMark } from "@/components/academy/lesson-progress";
import { PageHeader } from "@/components/page-header";
import { LESSONS } from "@/lib/academy/lessons";
import { requireRole } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Aprende a clipear" };

export default async function AprendePage() {
  await requireRole("CLIPPER");
  const minutes = LESSONS.reduce((a, l) => a + l.minutes, 0);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Aprende a clipear"
        description="Guías cortas para pasar de cero a tu primer clip aprobado. Gratis y a tu ritmo."
      />
      <section className="border-brand/30 from-brand/15 to-card relative overflow-hidden rounded-3xl border bg-gradient-to-br p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="bg-brand text-brand-foreground grid size-12 shrink-0 place-items-center rounded-2xl">
              <GraduationCap className="size-6" aria-hidden="true" />
            </span>
            <div>
              <p className="font-heading text-xl font-bold">Curso básico de clipping</p>
              <p className="text-muted-foreground text-sm">
                {LESSONS.length} lecciones · unos {minutes} minutos de lectura
              </p>
            </div>
          </div>
          <Link
            href={`/clipero/aprende/${LESSONS[0]!.slug}`}
            className="bg-brand text-brand-foreground inline-flex h-11 items-center justify-center gap-1.5 rounded-xl px-5 text-sm font-semibold hover:brightness-110"
          >
            Empezar <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <AcademyProgress total={LESSONS.length} />
      </section>
      <ol className="grid gap-3 md:grid-cols-2">
        {LESSONS.map((l, i) => (
          <li key={l.slug}>
            <Link
              href={`/clipero/aprende/${l.slug}`}
              className="group border-border bg-card hover:border-brand/50 focus-visible:ring-ring/50 flex h-full gap-4 rounded-2xl border p-4 transition-colors outline-none focus-visible:ring-3"
            >
              <span className="bg-muted text-muted-foreground group-hover:text-brand grid size-10 shrink-0 place-items-center rounded-xl font-mono text-sm font-bold">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{l.title}</span>
                  <LessonDoneMark slug={l.slug} />
                </span>
                <span className="text-muted-foreground mt-1 block text-sm">{l.summary}</span>
                <span className="text-muted-foreground mt-2 flex items-center gap-3 text-xs">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3" aria-hidden="true" /> {l.minutes} min
                  </span>
                  <span>{l.level}</span>
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
