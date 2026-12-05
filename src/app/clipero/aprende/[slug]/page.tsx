import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock, Lightbulb, TriangleAlert } from "lucide-react";
import { CompleteLessonButton } from "@/components/academy/lesson-progress";
import { Button } from "@/components/ui/button";
import { getLesson, LESSONS, type LessonBlock } from "@/lib/academy/lessons";
import { requireRole } from "@/lib/auth/guards";

export function generateStaticParams() {
  return LESSONS.map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const lesson = getLesson((await params).slug);
  return { title: lesson ? lesson.title : "Lección" };
}

function Block({ b }: { b: LessonBlock }) {
  switch (b.type) {
    case "p":
      return <p className="leading-relaxed">{b.text}</p>;
    case "h":
      return <h2 className="font-heading pt-2 text-xl font-semibold">{b.text}</h2>;
    case "list": {
      const Tag = b.ordered ? "ol" : "ul";
      return (
        <Tag
          className={
            b.ordered
              ? "marker:text-brand list-decimal space-y-2 pl-5 marker:font-bold"
              : "marker:text-brand list-disc space-y-2 pl-5"
          }
        >
          {b.items.map((it) => (
            <li key={it} className="leading-relaxed">
              {it}
            </li>
          ))}
        </Tag>
      );
    }
    case "tip":
      return (
        <p className="border-brand/40 bg-brand/10 flex gap-3 rounded-2xl border p-4 text-sm leading-relaxed">
          <Lightbulb className="text-brand mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <strong className="text-brand">Consejo: </strong>
            {b.text}
          </span>
        </p>
      );
    case "warn":
      return (
        <p className="border-warning/50 bg-warning/10 flex gap-3 rounded-2xl border p-4 text-sm leading-relaxed">
          <TriangleAlert className="text-warning mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{b.text}</span>
        </p>
      );
  }
}

export default async function LessonPage({ params }: { params: Promise<{ slug: string }> }) {
  await requireRole("CLIPPER");
  const { slug } = await params;
  const lesson = getLesson(slug);
  if (!lesson) notFound();
  const i = LESSONS.findIndex((l) => l.slug === slug);
  const prev = LESSONS[i - 1];
  const next = LESSONS[i + 1];
  return (
    <article className="mx-auto max-w-2xl space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/clipero/aprende">
          <ArrowLeft /> Aprende a clipear
        </Link>
      </Button>
      <header className="space-y-2">
        <p className="text-brand font-mono text-xs font-semibold tracking-[0.14em] uppercase">
          Lección {i + 1} de {LESSONS.length}
        </p>
        <h1 className="font-heading text-3xl font-bold">{lesson.title}</h1>
        <p className="text-muted-foreground">{lesson.summary}</p>
        <p className="text-muted-foreground flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3" aria-hidden="true" /> {lesson.minutes} min
          </span>
          <span>{lesson.level}</span>
        </p>
      </header>
      <div className="border-border bg-card space-y-4 rounded-3xl border p-6 text-[15px]">
        {lesson.blocks.map((b, k) => (
          <Block key={k} b={b} />
        ))}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <CompleteLessonButton slug={lesson.slug} />
        <div className="flex gap-2">
          {prev && (
            <Button asChild variant="outline" className="h-11">
              <Link href={`/clipero/aprende/${prev.slug}`}>
                <ArrowLeft /> Anterior
              </Link>
            </Button>
          )}
          {next ? (
            <Button asChild variant="brand" className="h-11">
              <Link href={`/clipero/aprende/${next.slug}`}>
                Siguiente <ArrowRight />
              </Link>
            </Button>
          ) : (
            <Button asChild variant="brand" className="h-11">
              <Link href="/clipero/campanas">
                Ir a las campañas <ArrowRight />
              </Link>
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
