"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, Lock } from "lucide-react";
import { cn } from "@/lib/utils";

type Step = {
  key: string;
  title: string;
  text: string;
  done: boolean;
  href?: string;
  action?: string;
};

/**
 * Pasos para participar en una campaña: leer el brief, conectar TikTok, enviar el clip y que
 * lo aprueben. El primer paso lo marca el propio clipero ("Ya lo leí"; se recuerda en este
 * navegador). Un paso se desbloquea cuando el anterior está hecho.
 */
export function CampaignSteps({
  campaignId,
  tiktokConnected,
  hasSubmission,
  hasApproved,
}: {
  campaignId: string;
  tiktokConnected: boolean;
  hasSubmission: boolean;
  hasApproved: boolean;
}) {
  const storageKey = `cliply:brief-leido:${campaignId}`;
  const [briefRead, setBriefRead] = useState(hasSubmission);
  useEffect(() => {
    if (!hasSubmission && localStorage.getItem(storageKey) === "1") setBriefRead(true);
  }, [hasSubmission, storageKey]);

  const steps: Step[] = [
    {
      key: "brief",
      title: "Lee el brief",
      text: "Revisa de qué se trata, las reglas, los hashtags y el material fuente.",
      done: briefRead,
      href: "#brief",
    },
    {
      key: "tiktok",
      title: "Conecta tu TikTok",
      text: "Con el login oficial: así verificamos que la cuenta es tuya y contamos tus vistas.",
      done: tiktokConnected,
      href: "/clipero#tiktok",
      action: "Conectar",
    },
    {
      key: "submit",
      title: "Envía tu clip",
      text: "Publícalo en tu TikTok y pega aquí el enlace.",
      done: hasSubmission,
      href: "#enviar",
      action: "Enviar",
    },
    {
      key: "approved",
      title: "Clip aprobado",
      text: "Lo revisamos y desde ahí cada mil vistas verificadas suma a tu billetera.",
      done: hasApproved,
    },
  ];
  const current = steps.findIndex((s) => !s.done);
  const allDone = current === -1;

  return (
    <section
      className="border-brand/30 bg-card rounded-2xl border p-5"
      aria-labelledby="steps-title"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 id="steps-title" className="text-lg font-semibold">
          {allDone ? "¡Ya estás ganando en esta campaña!" : "Cómo participar"}
        </h2>
        <span className="border-brand/40 bg-brand/10 text-brand rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-[0.12em] uppercase">
          {allDone ? "Completado" : `Paso ${current + 1} de ${steps.length}`}
        </span>
      </div>
      <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => {
          const locked = !s.done && i > current;
          const isCurrent = i === current;
          return (
            <li
              key={s.key}
              className={cn(
                "flex flex-col rounded-xl border p-3",
                isCurrent ? "border-brand/50 bg-brand/10" : "border-border bg-muted/30",
                locked && "opacity-60",
              )}
            >
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full border text-[11px] font-bold",
                    s.done
                      ? "bg-brand border-brand text-brand-foreground"
                      : isCurrent
                        ? "border-brand text-brand"
                        : "border-border text-muted-foreground",
                  )}
                >
                  {s.done ? (
                    <Check className="size-3.5" />
                  ) : locked ? (
                    <Lock className="size-3" />
                  ) : (
                    i + 1
                  )}
                </span>
                <p className={cn("text-sm font-semibold", s.done && "text-muted-foreground")}>
                  {s.title}
                  <span className="sr-only">
                    {s.done ? " (listo)" : locked ? " (bloqueado)" : " (paso actual)"}
                  </span>
                </p>
              </div>
              <p className="text-muted-foreground mt-1.5 text-xs leading-relaxed">{s.text}</p>
              {isCurrent && s.key === "brief" && (
                <button
                  type="button"
                  onClick={() => {
                    localStorage.setItem(storageKey, "1");
                    setBriefRead(true);
                  }}
                  className="bg-brand text-brand-foreground mt-3 inline-flex h-9 items-center justify-center gap-1 rounded-lg text-xs font-semibold"
                >
                  <Check className="size-3.5" aria-hidden="true" /> Ya lo leí
                </button>
              )}
              {isCurrent && s.href && s.action && (
                <Link
                  href={s.href}
                  className="bg-brand text-brand-foreground mt-3 inline-flex h-9 items-center justify-center gap-1 rounded-lg text-xs font-semibold"
                >
                  {s.action} <ChevronRight className="size-3.5" aria-hidden="true" />
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
