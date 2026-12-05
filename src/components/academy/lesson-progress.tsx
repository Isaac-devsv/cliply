"use client";

import { useEffect, useState } from "react";
import { Check, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

const KEY = "cliply:academia";

function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Lecciones completadas (se recuerdan en este navegador). */
export function useCompletedLessons() {
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => setDone(read()), []);
  const mark = (slug: string, value: boolean) => {
    const next = value ? [...new Set([...read(), slug])] : read().filter((s) => s !== slug);
    localStorage.setItem(KEY, JSON.stringify(next));
    setDone(next);
  };
  return { done, mark };
}

export function CompleteLessonButton({ slug }: { slug: string }) {
  const { done, mark } = useCompletedLessons();
  const isDone = done.includes(slug);
  return (
    <Button
      type="button"
      variant={isDone ? "outline" : "brand"}
      className="h-11"
      aria-pressed={isDone}
      onClick={() => mark(slug, !isDone)}
    >
      {isDone ? <CircleCheck /> : <Check />}
      {isDone ? "Completada" : "Marcar como completada"}
    </Button>
  );
}

export function LessonDoneMark({ slug }: { slug: string }) {
  const { done } = useCompletedLessons();
  if (!done.includes(slug)) return null;
  return (
    <span className="text-brand inline-flex items-center gap-1 text-xs font-semibold">
      <CircleCheck className="size-3.5" aria-hidden="true" /> Completada
    </span>
  );
}

export function AcademyProgress({ total }: { total: number }) {
  const { done } = useCompletedLessons();
  const n = Math.min(done.length, total);
  return (
    <div className="border-foreground/10 mt-5 border-t pt-4">
      <div className="text-muted-foreground mb-2 flex justify-between text-xs">
        <span>Tu avance</span>
        <span className="text-foreground font-medium tabular-nums">
          {n} de {total} lecciones
        </span>
      </div>
      <div
        className="bg-foreground/10 h-2 overflow-hidden rounded-full"
        role="progressbar"
        aria-label="Lecciones completadas"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={n}
      >
        <div
          className="bg-brand h-full rounded-full transition-[width] duration-500"
          style={{ width: `${(n / total) * 100}%` }}
        />
      </div>
    </div>
  );
}
