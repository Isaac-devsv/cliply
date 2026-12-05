"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  Landmark,
  Loader2,
  Megaphone,
  Mic,
  Music,
  Radio,
  Scissors,
  Search,
  Sparkles,
  Vote,
  type LucideIcon,
} from "lucide-react";
import type { Role, Vertical } from "@prisma/client";
import { Field, inputClass, selectClass } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ADVERTISER_TYPES,
  COUNTRIES,
  MAX_NICHES,
  NICHES,
  SECTORS,
  SOCIAL_NETWORKS,
  type AdvertiserTypeOption,
} from "@/lib/access/options";
import { cn } from "@/lib/utils";
import { submitAccessRequestAction, type AccessActionState } from "@/server/actions/access";

const TYPE_ICONS: Record<AdvertiserTypeOption["icon"], LucideIcon> = {
  music: Music,
  sparkles: Sparkles,
  radio: Radio,
  mic: Mic,
  building: Building2,
  briefcase: BriefcaseBusiness,
  landmark: Landmark,
  vote: Vote,
  help: CircleHelp,
};

const initial: AccessActionState = { ok: false };

function ReviewBadge() {
  return (
    <span className="border-border bg-muted text-muted-foreground inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap">
      <ClipboardCheck className="size-3" aria-hidden="true" /> pasa por revisión
    </span>
  );
}

function Disclosure({ summary, children }: { summary: string; children: React.ReactNode }) {
  return (
    <details className="group">
      <summary className="text-muted-foreground hover:text-foreground flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <ChevronRight
          className="size-4 transition-transform group-open:rotate-90"
          aria-hidden="true"
        />
        {summary}
      </summary>
      <div className="mt-3 space-y-3">{children}</div>
    </details>
  );
}

function SocialInputs({
  include,
}: {
  include: ("tiktok" | (typeof SOCIAL_NETWORKS)[number]["key"])[];
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {include.map((key) => {
        const label =
          key === "tiktok" ? "TikTok" : SOCIAL_NETWORKS.find((n) => n.key === key)!.label;
        const name = key === "tiktok" ? "tiktokHandle" : `social_${key}`;
        return (
          <div key={key} className="space-y-1">
            <label htmlFor={`reg-${name}`} className="text-sm font-medium">
              {label}
            </label>
            <Input
              id={`reg-${name}`}
              name={name}
              placeholder="@tucuenta"
              autoComplete="off"
              className={inputClass}
            />
          </div>
        );
      })}
    </div>
  );
}

export function RegistrationForm({
  accountEmail,
  defaultName = "",
  existingRoles = [],
  betaMode,
}: {
  /** Con sesión iniciada: el correo de la cuenta (no se puede cambiar). */
  accountEmail?: string;
  defaultName?: string;
  existingRoles?: Role[];
  betaMode: boolean;
}) {
  const [state, action, pending] = useActionState(submitAccessRequestAction, initial);
  const [role, setRole] = useState<"CLIPPER" | "ADVERTISER" | null>(null);
  const [picking, setPicking] = useState(false);
  const [vertical, setVertical] = useState<Vertical | null>(null);
  const [niches, setNiches] = useState<string[]>([]);
  const err = (k: string) => state.fieldErrors?.[k]?.[0];
  const chosenType = ADVERTISER_TYPES.find((t) => t.value === vertical) ?? null;
  const goesToReview = betaMode || Boolean(chosenType?.review);

  if (state.ok && state.result) {
    const already = state.result === "already";
    return (
      <div className="space-y-4 text-center">
        <CheckCircle2 className="text-success mx-auto size-12" aria-hidden="true" />
        <h2 className="font-heading text-2xl font-bold">
          {already ? "Ya tienes acceso" : "¡Solicitud recibida!"}
        </h2>
        <p className="text-muted-foreground">
          {already ? (
            <>Ese correo ya está admitido. Entra con tu correo para usar Cliply.</>
          ) : (
            <>
              Revisaremos tu perfil y te escribiremos
              {state.email ? (
                <>
                  {" "}
                  a <strong className="text-foreground">{state.email}</strong>
                </>
              ) : null}{" "}
              cuando te admitamos en la beta. Suele tomar de 1 a 3 días hábiles.
            </>
          )}
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button asChild>
            <Link href={already ? "/ingresar" : "/"}>
              {already ? "Iniciar sesión" : "Volver al inicio"}
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  // Selector de tipo de anunciante: se muestra en lugar del formulario sin desmontarlo
  // (así no se pierde lo ya escrito).
  const picker = (
    <div className="space-y-4" hidden={!picking}>
      <Button type="button" variant="outline" size="sm" onClick={() => setPicking(false)}>
        <ArrowLeft /> Volver
      </Button>
      <h2 id="type-title" className="font-heading text-xl font-bold">
        ¿Qué tipo de anunciante eres?
      </h2>
      <ul className="space-y-2" aria-labelledby="type-title">
        {ADVERTISER_TYPES.map((t) => {
          const Icon = TYPE_ICONS[t.icon];
          return (
            <li key={t.value}>
              <button
                type="button"
                onClick={() => {
                  setVertical(t.value);
                  setPicking(false);
                }}
                className={cn(
                  "border-border hover:border-foreground/40 focus-visible:ring-ring/50 flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors outline-none focus-visible:ring-3",
                  vertical === t.value && "border-primary bg-primary/5",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span className="flex-1">{t.label}</span>
                {t.review && <ReviewBadge />}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  const roleButton = (value: "CLIPPER" | "ADVERTISER", label: string, Icon: LucideIcon) => {
    const owned = existingRoles.includes(value);
    return (
      <label
        className={cn(
          "focus-within:ring-ring/50 flex h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 font-semibold transition-colors focus-within:ring-3",
          role === value
            ? "border-primary bg-primary/10"
            : "border-border hover:border-foreground/40",
          owned && "cursor-not-allowed opacity-50",
        )}
      >
        <input
          type="radio"
          name="role"
          value={value}
          checked={role === value}
          disabled={owned}
          onChange={() => setRole(value)}
          className="sr-only"
        />
        <Icon className="size-5" aria-hidden="true" />
        {label}
        {owned && <span className="text-muted-foreground text-xs font-normal">(ya lo tienes)</span>}
      </label>
    );
  };

  return (
    <form action={action} noValidate>
      {picker}
      <div className="space-y-6" hidden={picking}>
        {/* Campo trampa para bots */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden">
          <label>
            Sitio web
            <input type="text" name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        {vertical && <input type="hidden" name="vertical" value={vertical} />}

        {accountEmail ? (
          <p className="border-border bg-muted/40 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm">
            <span className="bg-success size-2 rounded-full" aria-hidden="true" />
            Continúas con tu cuenta: <strong className="truncate">{accountEmail}</strong>
          </p>
        ) : (
          <Field id="reg-email" label="Correo" error={err("email")}>
            {(a) => (
              <Input
                {...a}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="tu@correo.com"
                className={inputClass}
              />
            )}
          </Field>
        )}

        <Field id="reg-name" label="Tu nombre" error={err("name")}>
          {(a) => (
            <Input
              {...a}
              name="name"
              defaultValue={defaultName}
              autoComplete="name"
              maxLength={80}
              className={inputClass}
            />
          )}
        </Field>

        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium">¿Cómo vienes?</legend>
          <div className="grid grid-cols-2 gap-3">
            {roleButton("CLIPPER", "Soy clipero", Scissors)}
            {roleButton("ADVERTISER", "Soy anunciante", Megaphone)}
          </div>
          {err("role") && <p className="text-destructive text-sm">{err("role")}</p>}
        </fieldset>

        {role === "CLIPPER" && (
          <>
            <fieldset className="border-border space-y-3 rounded-2xl border p-4">
              <legend className="px-1 text-sm font-medium">
                ¿De qué haces clips?{" "}
                <span className="text-muted-foreground font-normal">· opcional</span>
              </legend>
              <p className="text-muted-foreground text-xs tabular-nums" aria-live="polite">
                {niches.length}/{MAX_NICHES}
              </p>
              <div className="flex flex-wrap gap-2">
                {NICHES.map((n) => {
                  const checked = niches.includes(n);
                  const full = !checked && niches.length >= MAX_NICHES;
                  return (
                    <label
                      key={n}
                      className={cn(
                        "focus-within:ring-ring/50 cursor-pointer rounded-full border px-3.5 py-1.5 text-sm transition-colors focus-within:ring-3",
                        checked
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border hover:border-foreground/40",
                        full && "cursor-not-allowed opacity-40",
                      )}
                    >
                      <input
                        type="checkbox"
                        name="niches"
                        value={n}
                        checked={checked}
                        disabled={full}
                        onChange={() =>
                          setNiches((s) => (checked ? s.filter((x) => x !== n) : [...s, n]))
                        }
                        className="sr-only"
                      />
                      {n}
                    </label>
                  );
                })}
              </div>
              {err("niches") && <p className="text-destructive text-sm">{err("niches")}</p>}
            </fieldset>

            <div className="space-y-3">
              <p className="text-sm font-medium">¿Dónde publicas?</p>
              <Field
                id="reg-tiktok"
                label={
                  <>
                    TikTok <span className="text-destructive">*</span>
                  </>
                }
                hint="Tu @ de TikTok para tu perfil. La cuenta la conectas después con un clic (login oficial de TikTok)."
                error={err("tiktokHandle")}
              >
                {(a) => (
                  <Input
                    {...a}
                    name="tiktokHandle"
                    placeholder="@tucuenta"
                    autoComplete="off"
                    className={inputClass}
                  />
                )}
              </Field>
              <Disclosure summary="Añadir otras redes (Instagram, YouTube, X, Twitch, Kick)">
                <SocialInputs include={["instagram", "youtube", "x", "twitch", "kick"]} />
              </Disclosure>
              {err("socials") && <p className="text-destructive text-sm">{err("socials")}</p>}
            </div>

            <fieldset className="space-y-1.5">
              <legend className="mb-1.5 text-sm font-medium">Fecha de nacimiento</legend>
              <div className="grid grid-cols-3 gap-3">
                {(
                  [
                    ["birthDay", "DD", 2, "Día"],
                    ["birthMonth", "MM", 2, "Mes"],
                    ["birthYear", "AAAA", 4, "Año"],
                  ] as const
                ).map(([name, ph, max, label]) => (
                  <Input
                    key={name}
                    name={name}
                    aria-label={label}
                    placeholder={ph}
                    inputMode="numeric"
                    maxLength={max}
                    autoComplete={
                      name === "birthDay"
                        ? "bday-day"
                        : name === "birthMonth"
                          ? "bday-month"
                          : "bday-year"
                    }
                    aria-invalid={Boolean(err("birthDate"))}
                    aria-describedby="birth-hint"
                    className={cn(inputClass, "text-center tabular-nums")}
                  />
                ))}
              </div>
              <p id="birth-hint" className="text-muted-foreground text-xs">
                Debes ser mayor de 18 años para cobrar como clipero.
              </p>
              {err("birthDate") && <p className="text-destructive text-sm">{err("birthDate")}</p>}
            </fieldset>

            <Field
              id="reg-country"
              label="País de nacimiento"
              hint="Nos ayuda con los pagos y las reglas de cada país."
              error={err("birthCountry")}
            >
              {(a) => (
                <select {...a} name="birthCountry" defaultValue="" className={selectClass}>
                  <option value="" disabled>
                    Elige tu país
                  </option>
                  {COUNTRIES.map(([code, name]) => (
                    <option key={code} value={code}>
                      {name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </>
        )}

        {role === "ADVERTISER" && (
          <>
            <div className="space-y-2">
              {chosenType ? (
                <div className="border-primary/60 bg-primary/5 flex items-center gap-3 rounded-xl border px-4 py-3">
                  {(() => {
                    const Icon = TYPE_ICONS[chosenType.icon];
                    return <Icon className="size-5 shrink-0" aria-hidden="true" />;
                  })()}
                  <span className="flex-1 font-medium">{chosenType.label}</span>
                  {chosenType.review && <ReviewBadge />}
                  <button
                    type="button"
                    onClick={() => setPicking(true)}
                    className="text-primary text-sm font-semibold underline-offset-4 hover:underline"
                  >
                    Cambiar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setPicking(true)}
                  aria-describedby={err("vertical") ? "vertical-error" : undefined}
                  className="border-border hover:border-foreground/40 focus-visible:ring-ring/50 flex w-full items-center justify-between rounded-xl border border-dashed px-4 py-3 text-left text-sm transition-colors outline-none focus-visible:ring-3"
                >
                  Elige tu tipo de anunciante
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
              )}
              {err("vertical") && (
                <p id="vertical-error" className="text-destructive text-sm">
                  {err("vertical")}
                </p>
              )}
              {chosenType?.review && (
                <p className="border-warning/50 bg-warning/10 rounded-xl border p-3 text-sm">
                  Las cuentas de <strong>{chosenType.label.toLowerCase()}</strong> las revisa
                  nuestro equipo antes de activarse. Te contactaremos para verificar la identidad y
                  la autorización de la entidad.
                </p>
              )}
            </div>

            {vertical && (
              <>
                <Field
                  id="reg-company"
                  label="Nombre de tu marca, proyecto o entidad"
                  error={err("companyName")}
                >
                  {(a) => (
                    <Input
                      {...a}
                      name="companyName"
                      maxLength={120}
                      placeholder="Ej.: Podcast Cuscatleco, Café Volcán"
                      className={inputClass}
                    />
                  )}
                </Field>

                <Field
                  id="reg-sector"
                  label="¿En qué sector estás?"
                  hint="Nos sirve para saber qué tipo de marcas usan Cliply y a qué cliperos invitar. No decide qué cuentas ves ni en qué orden."
                  error={err("sector")}
                >
                  {(a) => (
                    <div className="relative">
                      <Search
                        className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <Input
                        {...a}
                        name="sector"
                        list="reg-sectors"
                        maxLength={60}
                        autoComplete="off"
                        placeholder="Escribe para buscar tu sector…"
                        className={cn(inputClass, "pr-9 pl-9")}
                      />
                      <ChevronDown
                        className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <datalist id="reg-sectors">
                        {SECTORS.map((s) => (
                          <option key={s} value={s} />
                        ))}
                      </datalist>
                    </div>
                  )}
                </Field>

                <div className="space-y-2">
                  <p className="text-sm font-medium">Tus cuentas</p>
                  <Disclosure summary="Añadir tus redes (TikTok, Instagram, YouTube, Twitch, Kick, X)">
                    <SocialInputs
                      include={["tiktok", "instagram", "youtube", "twitch", "kick", "x"]}
                    />
                  </Disclosure>
                  <p className="text-muted-foreground text-xs">
                    Pon el @ o pega el enlace de tu perfil. No conecta ni verifica nada: nos dice
                    dónde mirar para entender tu contenido.
                  </p>
                  {(err("socials") || err("tiktokHandle")) && (
                    <p className="text-destructive text-sm">
                      {err("socials") ?? err("tiktokHandle")}
                    </p>
                  )}
                </div>

                <Field
                  id="reg-pitch"
                  label={
                    <>
                      Cuéntanos en una línea{" "}
                      <span className="text-muted-foreground font-normal">(opcional)</span>
                    </>
                  }
                  error={err("pitch")}
                >
                  {(a) => (
                    <Input
                      {...a}
                      name="pitch"
                      maxLength={200}
                      placeholder="¿Qué quieres promocionar?"
                      className={inputClass}
                    />
                  )}
                </Field>
              </>
            )}
          </>
        )}

        {role && (role === "CLIPPER" || vertical) && (
          <div className="space-y-2">
            <label className="flex cursor-pointer gap-3">
              <input
                type="checkbox"
                name="acceptTerms"
                className="accent-primary mt-0.5 size-5 shrink-0"
                aria-invalid={Boolean(err("acceptTerms"))}
                aria-describedby={err("acceptTerms") ? "terms-error" : undefined}
              />
              <span className="text-sm leading-relaxed">
                {role === "CLIPPER" ? "Soy mayor de 18 años y acepto el " : "Acepto el "}
                <Link
                  href={role === "CLIPPER" ? "/legal/acuerdo-clipero" : "/legal/acuerdo-anunciante"}
                  target="_blank"
                  className="text-primary font-semibold underline underline-offset-2"
                >
                  {role === "CLIPPER" ? "Acuerdo del Clipero" : "Acuerdo del Anunciante"}
                </Link>
                , los{" "}
                <Link
                  href="/legal/terminos"
                  target="_blank"
                  className="text-primary font-semibold underline underline-offset-2"
                >
                  Términos de Uso
                </Link>{" "}
                y la{" "}
                <Link
                  href="/legal/privacidad"
                  target="_blank"
                  className="text-primary font-semibold underline underline-offset-2"
                >
                  Política de Privacidad
                </Link>
                {role === "ADVERTISER" &&
                  ", y garantizo que tengo los derechos sobre el material que suba"}
                . Autorizo el tratamiento de mis datos personales conforme a la Política de
                Privacidad.
              </span>
            </label>
            {err("acceptTerms") && (
              <p id="terms-error" className="text-destructive text-sm">
                {err("acceptTerms")}
              </p>
            )}
            <Disclosure summary="¿Qué acepto exactamente?">
              <ul className="text-muted-foreground list-disc space-y-1 pl-5 text-sm">
                {role === "CLIPPER" ? (
                  <>
                    <li>Solo cobras por vistas verificadas con la API oficial de TikTok.</li>
                    <li>Cada clip lo revisa una persona antes de contar vistas.</li>
                    <li>Debes activar la etiqueta de contenido de marca en cada clip.</li>
                    <li>Las ganancias quedan retenidas 7 días por revisión antifraude.</li>
                  </>
                ) : (
                  <>
                    <li>Tu presupuesto queda en garantía y solo paga vistas verificadas.</li>
                    <li>El saldo que no se use se te devuelve al cerrar la campaña.</li>
                    <li>Respondes por los derechos del material que entregas a los cliperos.</li>
                    <li>Cliply revisa cada clip antes de que empiece a contar vistas.</li>
                  </>
                )}
              </ul>
            </Disclosure>
          </div>
        )}

        {state.message && !state.ok && (
          <p role="alert" className="text-destructive text-sm">
            {state.message}
          </p>
        )}

        <Button
          type="submit"
          className="h-12 w-full text-base"
          disabled={pending || !role || (role === "ADVERTISER" && !vertical)}
        >
          {pending && <Loader2 className="animate-spin" />}
          {goesToReview ? "Solicitar acceso" : "Crear cuenta"}
        </Button>
        <div className="text-center">
          <Link
            href="/"
            className="text-muted-foreground hover:text-foreground text-sm font-medium"
          >
            Cancelar registro
          </Link>
        </div>
        {!accountEmail && (
          <p className="border-border text-muted-foreground border-t pt-4 text-center text-sm">
            ¿Ya tienes acceso?{" "}
            <Link href="/ingresar" className="text-primary font-semibold">
              Inicia sesión
            </Link>
          </p>
        )}
      </div>
    </form>
  );
}
