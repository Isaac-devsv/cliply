"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { Vertical } from "@prisma/client";
import { Field, MoneyInput, inputClass, selectClass } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  CAMPAIGN_LIMITS,
  WIZARD_STEPS,
  campaignInputSchema,
  splitHashtags,
  type CampaignBrief,
  type CampaignIntent,
} from "@/lib/campaigns/schema";
import { formatCompactNumber, formatNumber, formatUSD, parseUSDToCents } from "@/lib/money";
import { estimateReach } from "@/lib/simulator";
import { cn } from "@/lib/utils";
import { VERTICAL_LABELS } from "@/lib/validation/auth";
import { generateBriefAction, saveCampaignAction } from "@/server/actions/campaigns";

// ─── Estado del formulario (todo como texto; se convierte al validar) ──

export type WizardInitial = {
  title: string;
  objective: string;
  description: string;
  vertical: Vertical | "";
  rules: string;
  assets: string[];
  hashtags: string;
  brief: CampaignBrief | null;
  budget: string;
  cpm: string;
  perClipCap: string;
  minFollowers: string;
  startDate: string;
  endDate: string;
  declaration: boolean;
  politicalAck: boolean;
  confidential: boolean;
  publicTitle: string;
  publicBrief: string;
  communityChat: boolean;
};

type BriefDraft = {
  summary: string;
  hooks: string;
  tone: string;
  hashtags: string;
  avoid: string;
  durMin: string;
  durMax: string;
  suggestedCpmCents: number;
  cpmMinCents: number;
  cpmMaxCents: number;
  politicalRisk: boolean;
  source: "ai" | "template";
};

function briefToDraft(b: CampaignBrief): BriefDraft {
  return {
    summary: b.summary,
    hooks: b.hooks.join("\n"),
    tone: b.tone,
    hashtags: b.hashtags.join(" "),
    avoid: b.avoid.join("\n"),
    durMin: String(b.durationSeconds.min),
    durMax: String(b.durationSeconds.max),
    suggestedCpmCents: b.suggestedCpmCents,
    cpmMinCents: b.cpmRange.minCents,
    cpmMaxCents: b.cpmRange.maxCents,
    politicalRisk: b.politicalRisk,
    source: b.source,
  };
}

const lines = (s: string) =>
  s
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

function draftToBrief(d: BriefDraft) {
  return {
    summary: d.summary,
    hooks: lines(d.hooks),
    tone: d.tone,
    hashtags: splitHashtags(d.hashtags),
    avoid: lines(d.avoid),
    durationSeconds: { min: Number.parseInt(d.durMin, 10), max: Number.parseInt(d.durMax, 10) },
    suggestedCpmCents: d.suggestedCpmCents,
    cpmRange: { minCents: d.cpmMinCents, maxCents: d.cpmMaxCents },
    politicalRisk: d.politicalRisk,
    source: d.source,
  };
}

const toCents = (s: string) => parseUSDToCents(s) ?? Number.NaN;
const centsToInput = (c: number) => (c / 100).toFixed(2);

type Errors = Record<string, string | undefined>;

export function CampaignWizard({
  initial,
  campaignId,
  today,
  verticals,
  political = false,
}: {
  initial: WizardInitial;
  campaignId?: string;
  /** Tipos de anunciante que puede elegir (Gobierno/Político solo si su cuenta es de ese tipo). */
  verticals: readonly Vertical[];
  /** Cuenta de Campaña electoral/partido aprobada por el admin. */
  political?: boolean;
  /** "YYYY-MM-DD" de hoy en El Salvador, calculado en el servidor. */
  today: string;
}) {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(initial);
  const [brief, setBrief] = useState<BriefDraft | null>(
    initial.brief ? briefToDraft(initial.brief) : null,
  );
  const [briefNotice, setBriefNotice] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [generating, startGenerating] = useTransition();
  const [saving, startSaving] = useTransition();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const set = <K extends keyof WizardInitial>(key: K, value: WizardInitial[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const setB = <K extends keyof BriefDraft>(key: K, value: BriefDraft[K]) =>
    setBrief((b) => (b ? { ...b, [key]: value } : b));

  const values = useMemo(
    () => ({
      title: form.title,
      objective: form.objective,
      description: form.description,
      vertical: form.vertical || undefined,
      rules: form.rules,
      sourceAssets: form.assets.map((a) => a.trim()).filter(Boolean),
      hashtags: splitHashtags(form.hashtags),
      budgetCents: toCents(form.budget),
      cpmCents: toCents(form.cpm),
      perClipCapCents: toCents(form.perClipCap),
      minFollowers: form.minFollowers.trim() === "" ? 0 : Number(form.minFollowers),
      startDate: form.startDate,
      endDate: form.endDate,
      notPoliticalDeclaration: political ? false : form.declaration,
      politicalAck: form.politicalAck,
      confidential: form.confidential,
      publicTitle: form.confidential ? form.publicTitle : "",
      publicBrief: form.confidential ? form.publicBrief : "",
      communityChat: form.communityChat,
      aiBrief: brief ? draftToBrief(brief) : null,
    }),
    [form, brief, political],
  );

  function collectErrors(intent: CampaignIntent): Errors {
    const res = campaignInputSchema(intent, today, { political }).safeParse(values);
    if (res.success) return {};
    const out: Errors = {};
    for (const issue of res.error.issues) {
      const key = String(issue.path[0] ?? "form");
      out[key] ??= issue.message;
    }
    return out;
  }

  function goTo(next: number) {
    setStep(next);
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  function next() {
    const all = collectErrors("draft");
    const fields: readonly string[] = WIZARD_STEPS[step]!.fields;
    const stepErrors = Object.fromEntries(Object.entries(all).filter(([k]) => fields.includes(k)));
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length > 0) {
      toast.error("Revisa los campos marcados");
      return;
    }
    goTo(step + 1);
  }

  function generate() {
    const req = {
      title: form.title,
      objective: form.objective,
      description: form.description,
      vertical: form.vertical,
      rules: form.rules,
    };
    startGenerating(async () => {
      const res = await generateBriefAction(req);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      setBrief(briefToDraft(res.result.brief));
      setBriefNotice(res.result.notice ?? null);
      setErrors((e) => ({ ...e, aiBrief: undefined }));
      // Si el anunciante no tocó el CPM por defecto, proponemos el sugerido.
      if (form.cpm === initial.cpm) set("cpm", centsToInput(res.result.brief.suggestedCpmCents));
      toast.success(res.result.source === "ai" ? "Brief generado con IA" : "Plantilla lista");
    });
  }

  function save(intent: CampaignIntent) {
    const all = collectErrors(intent);
    if (Object.keys(all).length > 0) {
      setErrors(all);
      const first = WIZARD_STEPS.findIndex((s) =>
        (s.fields as readonly string[]).some((f) => all[f]),
      );
      if (first >= 0 && first !== step) goTo(first);
      toast.error("Hay campos por corregir");
      return;
    }
    startSaving(async () => {
      const res = await saveCampaignAction({ campaignId, intent, values });
      // Si todo sale bien, la acción redirige y no llegamos aquí.
      if (res && !res.ok) {
        const fe = res.fieldErrors ?? {};
        setErrors(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k, v?.[0]])));
        toast.error(res.message ?? "No se pudo guardar");
      }
    });
  }

  const budgetCents = toCents(form.budget);
  const cpmCents = toCents(form.cpm);
  const estimate =
    Number.isSafeInteger(budgetCents) && Number.isSafeInteger(cpmCents) && cpmCents > 0
      ? estimateReach(budgetCents, cpmCents)
      : null;

  const current = WIZARD_STEPS[step]!;
  const isLast = step === WIZARD_STEPS.length - 1;

  return (
    <div className="mx-auto max-w-3xl">
      {/* Progreso */}
      <nav aria-label="Pasos para crear la campaña" className="mb-6">
        <p className="text-muted-foreground mb-2 text-sm sm:hidden">
          Paso {step + 1} de {WIZARD_STEPS.length}
        </p>
        <ol className="flex gap-1.5 sm:gap-2">
          {WIZARD_STEPS.map((s, i) => (
            <li key={s.id} className="flex-1" aria-current={i === step ? "step" : undefined}>
              <span
                className={cn(
                  "block h-1.5 rounded-full transition-colors",
                  i < step ? "bg-primary" : i === step ? "bg-brand" : "bg-muted",
                )}
                aria-hidden="true"
              />
              <span
                className={cn(
                  "mt-2 hidden text-xs sm:block",
                  i === step ? "text-foreground font-medium" : "text-muted-foreground",
                )}
              >
                {s.label}
              </span>
              <span className="sr-only">
                {s.label}
                {i < step ? " (completado)" : i === step ? " (actual)" : ""}
              </span>
            </li>
          ))}
        </ol>
      </nav>

      <section className="border-border bg-card rounded-2xl border p-5 sm:p-7">
        <h2 ref={headingRef} tabIndex={-1} className="mb-5 text-xl font-semibold outline-none">
          {current.label}
        </h2>

        {current.id === "objetivo" && (
          <div className="space-y-5">
            <Field id="title" label="Título de la campaña" error={errors.title}>
              {(a) => (
                <Input
                  {...a}
                  className={inputClass}
                  value={form.title}
                  maxLength={80}
                  onChange={(e) => set("title", e.target.value)}
                  placeholder="Ej.: Clips del podcast Café y Negocios"
                />
              )}
            </Field>
            <Field
              id="objective"
              label="Objetivo"
              hint="¿Qué quieres lograr? Una o dos oraciones."
              error={errors.objective}
            >
              {(a) => (
                <Input
                  {...a}
                  className={inputClass}
                  value={form.objective}
                  maxLength={200}
                  onChange={(e) => set("objective", e.target.value)}
                  placeholder="Ej.: Llevar más oyentes salvadoreños al podcast"
                />
              )}
            </Field>
            <Field
              id="description"
              label="Descripción"
              hint="Cuéntales a los cliperos de qué trata tu contenido, tu audiencia y qué te gustaría ver."
              error={errors.description}
            >
              {(a) => (
                <Textarea
                  {...a}
                  rows={5}
                  value={form.description}
                  maxLength={2000}
                  onChange={(e) => set("description", e.target.value)}
                />
              )}
            </Field>
            <Field id="vertical" label="Tipo de anunciante" error={errors.vertical}>
              {(a) => (
                <select
                  {...a}
                  className={selectClass}
                  value={form.vertical}
                  onChange={(e) => set("vertical", e.target.value as Vertical)}
                >
                  <option value="">Elige una opción</option>
                  {verticals.map((v) => (
                    <option key={v} value={v}>
                      {VERTICAL_LABELS[v]}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
        )}

        {current.id === "objetivo" && (
          <div className="border-border mt-6 space-y-4 rounded-xl border p-4">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="accent-primary mt-0.5 size-5 shrink-0"
                checked={form.confidential}
                onChange={(e) => set("confidential", e.target.checked)}
              />
              <span className="text-sm">
                <strong className="block">Campaña confidencial</strong>
                <span className="text-muted-foreground">
                  Los cliperos verán solo un título y una descripción generales. Para ver la marca,
                  el material y el brief deben postularse, y tú decides a quién admites.
                </span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="accent-primary mt-0.5 size-5 shrink-0"
                checked={form.communityChat}
                onChange={(e) => set("communityChat", e.target.checked)}
              />
              <span className="text-sm">
                <strong className="block">Solicitar chat de campaña para la comunidad</strong>
                <span className="text-muted-foreground">
                  El equipo de Cliply crea y modera un chat de tu campaña donde los cliperos hacen
                  preguntas y tú compartes novedades.
                </span>
              </span>
            </label>
            {form.confidential && (
              <div className="space-y-4">
                <Field
                  id="publicTitle"
                  label="Título público"
                  hint="Lo que ven todos los cliperos. Evita nombres de marca o productos."
                  error={errors.publicTitle}
                >
                  {(a) => (
                    <Input
                      {...a}
                      className={inputClass}
                      value={form.publicTitle}
                      maxLength={80}
                      onChange={(e) => set("publicTitle", e.target.value)}
                      placeholder="Ej.: Lanzamiento de una marca de bebidas"
                    />
                  )}
                </Field>
                <Field
                  id="publicBrief"
                  label="Descripción pública"
                  hint="Qué tipo de clips buscas y para qué público, sin revelar detalles confidenciales."
                  error={errors.publicBrief}
                >
                  {(a) => (
                    <Textarea
                      {...a}
                      rows={3}
                      value={form.publicBrief}
                      maxLength={600}
                      onChange={(e) => set("publicBrief", e.target.value)}
                      placeholder="Ej.: Clips cortos y divertidos para jóvenes de 18 a 30 años. Te compartimos el material al admitirte."
                    />
                  )}
                </Field>
              </div>
            )}
          </div>
        )}

        {current.id === "material" && (
          <div className="space-y-6">
            <fieldset className="space-y-3">
              <legend className="text-sm font-medium">Enlaces al material fuente</legend>
              <p className="text-muted-foreground text-xs">
                Videos o carpetas compartidas (Google Drive, Dropbox, YouTube…). Los cliperos los
                descargarán para crear sus clips.
              </p>
              {form.assets.map((url, i) => (
                <div key={i} className="flex gap-2">
                  <Input
                    aria-label={`Enlace ${i + 1}`}
                    aria-invalid={Boolean(errors.sourceAssets)}
                    className={inputClass}
                    type="url"
                    inputMode="url"
                    value={url}
                    placeholder="https://"
                    onChange={(e) =>
                      set(
                        "assets",
                        form.assets.map((a, j) => (j === i ? e.target.value : a)),
                      )
                    }
                  />
                  {form.assets.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      className="size-11 shrink-0"
                      aria-label={`Quitar enlace ${i + 1}`}
                      onClick={() =>
                        set(
                          "assets",
                          form.assets.filter((_, j) => j !== i),
                        )
                      }
                    >
                      <Trash2 />
                    </Button>
                  )}
                </div>
              ))}
              {errors.sourceAssets && (
                <p className="text-destructive text-sm">{errors.sourceAssets}</p>
              )}
              {form.assets.length < CAMPAIGN_LIMITS.maxAssets && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-10"
                  onClick={() => set("assets", [...form.assets, ""])}
                >
                  <Plus /> Agregar enlace
                </Button>
              )}
            </fieldset>
            <Field
              id="rules"
              label="Reglas para los clips (opcional)"
              hint="Ej.: mencionar el nombre del podcast, no usar groserías, incluir el enlace en la bio."
              error={errors.rules}
            >
              {(a) => (
                <Textarea
                  {...a}
                  rows={4}
                  value={form.rules}
                  maxLength={2000}
                  onChange={(e) => set("rules", e.target.value)}
                />
              )}
            </Field>
            <Field
              id="hashtags"
              label="Hashtags obligatorios (opcional)"
              hint="Sepáralos con espacios o comas. Máximo 10."
              error={errors.hashtags}
            >
              {(a) => (
                <Input
                  {...a}
                  className={inputClass}
                  value={form.hashtags}
                  onChange={(e) => set("hashtags", e.target.value)}
                  placeholder="#cafeynegocios #emprendimiento"
                />
              )}
            </Field>
          </div>
        )}

        {current.id === "brief" && (
          <div className="space-y-5">
            <div className="bg-accent/60 rounded-xl p-4 text-sm">
              <p>
                La IA prepara un brief para los cliperos a partir de tu objetivo: ideas de gancho,
                tono, hashtags, qué evitar y un CPM sugerido. <strong>Puedes editarlo todo</strong>{" "}
                antes de guardar.
              </p>
              <Button type="button" className="mt-3 h-10" onClick={generate} disabled={generating}>
                {generating ? <Loader2 className="animate-spin" /> : <Sparkles />}
                {generating ? "Generando…" : brief ? "Volver a generar" : "Generar brief con IA"}
              </Button>
            </div>
            <div aria-live="polite" className="space-y-3">
              {briefNotice && (
                <p className="text-muted-foreground text-sm">
                  <AlertTriangle className="text-warning mr-1 inline size-4" aria-hidden="true" />
                  {briefNotice}
                </p>
              )}
              {brief?.politicalRisk && (
                <div
                  role="alert"
                  className="border-destructive/40 bg-destructive/5 rounded-xl border p-4 text-sm"
                >
                  <strong>Posible contenido político.</strong> TikTok prohíbe pagar a creadores por
                  contenido político o electoral, y Cliply no acepta este tipo de campañas. Si tu
                  campaña no es política, revisa el objetivo y la descripción.
                </div>
              )}
              {errors.aiBrief && <p className="text-destructive text-sm">{errors.aiBrief}</p>}
            </div>

            {brief ? (
              <div className="space-y-5">
                <Field id="b-summary" label="Resumen">
                  {(a) => (
                    <Textarea
                      {...a}
                      rows={4}
                      value={brief.summary}
                      maxLength={800}
                      onChange={(e) => setB("summary", e.target.value)}
                    />
                  )}
                </Field>
                <Field id="b-hooks" label="Ideas de gancho (una por línea, de 3 a 5)">
                  {(a) => (
                    <Textarea
                      {...a}
                      rows={5}
                      value={brief.hooks}
                      onChange={(e) => setB("hooks", e.target.value)}
                    />
                  )}
                </Field>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field id="b-tone" label="Tono">
                    {(a) => (
                      <Input
                        {...a}
                        className={inputClass}
                        value={brief.tone}
                        maxLength={200}
                        onChange={(e) => setB("tone", e.target.value)}
                      />
                    )}
                  </Field>
                  <Field id="b-hashtags" label="Hashtags sugeridos">
                    {(a) => (
                      <Input
                        {...a}
                        className={inputClass}
                        value={brief.hashtags}
                        onChange={(e) => setB("hashtags", e.target.value)}
                      />
                    )}
                  </Field>
                </div>
                <Field id="b-avoid" label="Qué evitar (uno por línea)">
                  {(a) => (
                    <Textarea
                      {...a}
                      rows={4}
                      value={brief.avoid}
                      onChange={(e) => setB("avoid", e.target.value)}
                    />
                  )}
                </Field>
                <div className="grid grid-cols-2 gap-5">
                  <Field id="b-dmin" label="Duración mínima (s)">
                    {(a) => (
                      <Input
                        {...a}
                        className={inputClass}
                        type="number"
                        inputMode="numeric"
                        min={5}
                        max={180}
                        value={brief.durMin}
                        onChange={(e) => setB("durMin", e.target.value)}
                      />
                    )}
                  </Field>
                  <Field id="b-dmax" label="Duración máxima (s)">
                    {(a) => (
                      <Input
                        {...a}
                        className={inputClass}
                        type="number"
                        inputMode="numeric"
                        min={5}
                        max={180}
                        value={brief.durMax}
                        onChange={(e) => setB("durMax", e.target.value)}
                      />
                    )}
                  </Field>
                </div>
                <div className="border-border rounded-xl border p-4 text-sm">
                  <p>
                    CPM sugerido: <strong>{formatUSD(brief.suggestedCpmCents)}</strong> por mil
                    vistas (rango {formatUSD(brief.cpmMinCents)} – {formatUSD(brief.cpmMaxCents)}).
                  </p>
                  <Button
                    type="button"
                    variant="link"
                    className="h-auto px-0"
                    onClick={() => {
                      set("cpm", centsToInput(brief.suggestedCpmCents));
                      toast.success("CPM actualizado");
                    }}
                  >
                    Usar el CPM sugerido
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  className="text-muted-foreground h-9 px-2"
                  onClick={() => {
                    setBrief(null);
                    setBriefNotice(null);
                  }}
                >
                  Quitar el brief
                </Button>
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">
                El brief es opcional, pero ayuda mucho a que los clips se ajusten a lo que buscas.
              </p>
            )}
          </div>
        )}

        {current.id === "presupuesto" && (
          <div className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                id="budget"
                label="Presupuesto total (USD)"
                hint={`Mínimo ${formatUSD(CAMPAIGN_LIMITS.budgetMinCents)}. Solo se gasta en vistas verificadas.`}
                error={errors.budgetCents}
              >
                {(a) => (
                  <MoneyInput
                    {...a}
                    value={form.budget}
                    onChange={(e) => set("budget", e.target.value)}
                  />
                )}
              </Field>
              <Field
                id="cpm"
                label="CPM: pago por cada 1,000 vistas"
                hint={`Entre ${formatUSD(CAMPAIGN_LIMITS.cpmMinCents)} y ${formatUSD(CAMPAIGN_LIMITS.cpmMaxCents)}.`}
                error={errors.cpmCents}
              >
                {(a) => (
                  <MoneyInput
                    {...a}
                    value={form.cpm}
                    onChange={(e) => set("cpm", e.target.value)}
                  />
                )}
              </Field>
              <Field
                id="perClipCap"
                label="Tope por clip (USD)"
                hint="Lo máximo que puede ganar un solo clip. Reparte el presupuesto entre más cliperos."
                error={errors.perClipCapCents}
              >
                {(a) => (
                  <MoneyInput
                    {...a}
                    value={form.perClipCap}
                    onChange={(e) => set("perClipCap", e.target.value)}
                  />
                )}
              </Field>
              <Field
                id="minFollowers"
                label="Seguidores mínimos del clipero"
                hint="0 para aceptar a cualquier clipero."
                error={errors.minFollowers}
              >
                {(a) => (
                  <Input
                    {...a}
                    className={inputClass}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={form.minFollowers}
                    onChange={(e) => set("minFollowers", e.target.value)}
                  />
                )}
              </Field>
              <Field id="startDate" label="Inicio" error={errors.startDate}>
                {(a) => (
                  <Input
                    {...a}
                    className={inputClass}
                    type="date"
                    min={today}
                    value={form.startDate}
                    onChange={(e) => set("startDate", e.target.value)}
                  />
                )}
              </Field>
              <Field
                id="endDate"
                label="Cierre"
                hint={`Máximo ${CAMPAIGN_LIMITS.maxDurationDays} días.`}
                error={errors.endDate}
              >
                {(a) => (
                  <Input
                    {...a}
                    className={inputClass}
                    type="date"
                    min={form.startDate || today}
                    value={form.endDate}
                    onChange={(e) => set("endDate", e.target.value)}
                  />
                )}
              </Field>
            </div>
            {estimate && (
              <div className="bg-muted/60 rounded-xl p-4 text-sm" aria-live="polite">
                <p className="font-medium">Estimación (no es una garantía)</p>
                <ul className="text-muted-foreground mt-2 space-y-1">
                  <li>
                    Pagas hasta{" "}
                    <strong className="text-foreground">{formatNumber(estimate.paidViews)}</strong>{" "}
                    vistas verificadas; alcance estimado de {formatCompactNumber(estimate.reachLow)}{" "}
                    a {formatCompactNumber(estimate.reachHigh)}.
                  </li>
                  <li>
                    Entre {formatNumber(estimate.clipsLow)} y {formatNumber(estimate.clipsHigh)}{" "}
                    clips para consumir el presupuesto.
                  </li>
                  <li>
                    Los cliperos ganan {formatUSD(estimate.clipperCpmCents)} por mil vistas (75 %);
                    el 25 % es la comisión de Cliply.
                  </li>
                </ul>
              </div>
            )}
          </div>
        )}

        {current.id === "declaracion" && political && (
          <div className="space-y-4">
            <p className="text-sm">
              Tu cuenta es de <strong>campaña electoral / partido</strong> y fue aprobada por el
              equipo de Cliply. Estas campañas tienen reglas adicionales:
            </p>
            <ul className="text-muted-foreground list-disc space-y-1 pl-5 text-sm">
              <li>El equipo revisa la campaña antes de activarla y cada clip antes de pagarlo.</li>
              <li>
                TikTok restringe el contenido político pagado: los clips pueden ser rechazados o
                retirados por la plataforma y eso no genera pagos.
              </li>
              <li>Debes cumplir la ley electoral vigente (períodos de propaganda y veda).</li>
            </ul>
            <label
              className={cn(
                "flex cursor-pointer gap-3 rounded-xl border-2 p-4",
                form.politicalAck ? "border-primary" : "border-border",
                errors.politicalAck && "border-destructive",
              )}
            >
              <input
                type="checkbox"
                className="accent-primary mt-0.5 size-5 shrink-0"
                checked={form.politicalAck}
                aria-describedby={errors.politicalAck ? "pack-error" : undefined}
                aria-invalid={Boolean(errors.politicalAck)}
                onChange={(e) => set("politicalAck", e.target.checked)}
              />
              <span className="text-sm">
                Declaro que esta campaña es <strong>contenido político o electoral</strong>, que
                cumple la ley electoral, que acepto la revisión del equipo de Cliply y que tengo los
                derechos sobre el material fuente.
              </span>
            </label>
            {errors.politicalAck && (
              <p id="pack-error" className="text-destructive text-sm">
                {errors.politicalAck}
              </p>
            )}
          </div>
        )}

        {current.id === "declaracion" && !political && (
          <div className="space-y-4">
            <p className="text-sm">
              TikTok restringe pagar a creadores por contenido político. En Cliply, las campañas de
              partidos, candidatos y elecciones solo las publican cuentas de campaña electoral
              aprobadas por el equipo; la moderación con IA marca los clips de ese tipo para
              revisión humana.
            </p>
            <label
              className={cn(
                "flex cursor-pointer gap-3 rounded-xl border-2 p-4",
                form.declaration ? "border-primary" : "border-border",
                errors.notPoliticalDeclaration && "border-destructive",
              )}
            >
              <input
                type="checkbox"
                className="accent-primary mt-0.5 size-5 shrink-0"
                checked={form.declaration}
                aria-describedby={errors.notPoliticalDeclaration ? "decl-error" : undefined}
                aria-invalid={Boolean(errors.notPoliticalDeclaration)}
                onChange={(e) => set("declaration", e.target.checked)}
              />
              <span className="text-sm">
                Declaro que esta campaña <strong>no es contenido político ni electoral</strong> y
                que tengo los derechos sobre el material fuente que comparto.
              </span>
            </label>
            {errors.notPoliticalDeclaration && (
              <p id="decl-error" className="text-destructive text-sm">
                {errors.notPoliticalDeclaration}
              </p>
            )}
            <p className="text-muted-foreground text-xs">
              Puedes guardar un borrador sin esta declaración, pero es obligatoria para fondear la
              campaña.
            </p>
          </div>
        )}

        {current.id === "revision" && (
          <dl className="divide-border divide-y text-sm">
            {[
              ["Título", form.title],
              ["Objetivo", form.objective],
              ["Tipo", form.vertical ? VERTICAL_LABELS[form.vertical] : "—"],
              ["Material", `${values.sourceAssets.length} enlace(s)`],
              ["Hashtags", values.hashtags.join(" ") || "—"],
              [
                "Brief",
                brief
                  ? brief.source === "ai"
                    ? "Generado con IA (editado por ti)"
                    : "Plantilla"
                  : "Sin brief",
              ],
              ["Presupuesto", Number.isSafeInteger(budgetCents) ? formatUSD(budgetCents) : "—"],
              [
                "CPM",
                Number.isSafeInteger(cpmCents) ? `${formatUSD(cpmCents)} por mil vistas` : "—",
              ],
              [
                "Tope por clip",
                Number.isSafeInteger(values.perClipCapCents)
                  ? formatUSD(values.perClipCapCents)
                  : "—",
              ],
              ["Seguidores mínimos", formatNumber(values.minFollowers || 0)],
              ["Fechas", `${form.startDate} → ${form.endDate}`],
              [
                "Confidencial",
                form.confidential ? `Sí · se publica como «${form.publicTitle}»` : "No",
              ],
              ["Chat de campaña", form.communityChat ? "Solicitado al equipo de Cliply" : "No"],
              political
                ? ["Declaración política", form.politicalAck ? "Aceptada" : "Pendiente"]
                : ["Declaración no política", form.declaration ? "Confirmada" : "Pendiente"],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-3 gap-3 py-2.5">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="col-span-2 break-words">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {/* Navegación */}
      <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="ghost"
          className="h-11"
          onClick={() => goTo(step - 1)}
          disabled={step === 0 || saving}
        >
          <ArrowLeft /> Atrás
        </Button>
        {isLast ? (
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={saving}
              onClick={() => save("draft")}
            >
              Guardar borrador
            </Button>
            <Button type="button" className="h-11" disabled={saving} onClick={() => save("submit")}>
              {saving ? <Loader2 className="animate-spin" /> : <Check />}
              Continuar al fondeo
            </Button>
          </div>
        ) : (
          <Button type="button" className="h-11" onClick={next}>
            Siguiente <ArrowRight />
          </Button>
        )}
      </div>
    </div>
  );
}
