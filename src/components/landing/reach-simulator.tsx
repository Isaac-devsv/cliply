"use client";

import { useId, useState } from "react";
import { Slider } from "@/components/ui/slider";
import { formatCompactNumber, formatNumber, formatUSD } from "@/lib/money";
import { estimateReach } from "@/lib/simulator";

const BUDGET_STEPS = [5_000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000]; // centavos

export function ReachSimulator() {
  const [budgetIdx, setBudgetIdx] = useState(2);
  const [cpmCents, setCpmCents] = useState(200);
  const budgetId = useId();
  const cpmId = useId();

  const budgetCents = BUDGET_STEPS[budgetIdx] ?? 25_000;
  const est = estimateReach(budgetCents, cpmCents);

  return (
    <div className="border-border bg-card grid gap-6 rounded-3xl border p-5 shadow-sm sm:p-8 lg:grid-cols-[1fr_1.1fr] lg:gap-10">
      <div className="space-y-8">
        <div className="space-y-4">
          <div className="flex items-baseline justify-between">
            <label id={budgetId} className="text-sm font-medium">
              Presupuesto
            </label>
            <output
              aria-labelledby={budgetId}
              className="font-heading text-2xl font-bold tabular-nums"
            >
              {formatUSD(budgetCents)}
            </output>
          </div>
          <Slider
            aria-labelledby={budgetId}
            min={0}
            max={BUDGET_STEPS.length - 1}
            step={1}
            value={[budgetIdx]}
            onValueChange={([v]) => setBudgetIdx(v ?? 0)}
          />
          <div className="text-muted-foreground flex justify-between text-xs">
            <span>$50</span>
            <span>$5,000</span>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-baseline justify-between">
            <label id={cpmId} className="text-sm font-medium">
              CPM <span className="text-muted-foreground font-normal">(pago por mil vistas)</span>
            </label>
            <output
              aria-labelledby={cpmId}
              className="font-heading text-2xl font-bold tabular-nums"
            >
              {formatUSD(cpmCents)}
            </output>
          </div>
          <Slider
            aria-labelledby={cpmId}
            min={50}
            max={1000}
            step={25}
            value={[cpmCents]}
            onValueChange={([v]) => setCpmCents(v ?? 200)}
          />
          <div className="text-muted-foreground flex justify-between text-xs">
            <span>$0.50</span>
            <span>$10.00</span>
          </div>
        </div>
      </div>

      <div
        className="bg-primary text-primary-foreground flex flex-col justify-between gap-6 rounded-2xl p-6"
        aria-live="polite"
      >
        <div>
          <p className="text-primary-foreground/70 text-sm">Alcance estimado</p>
          <p className="font-heading text-3xl font-bold tabular-nums sm:text-5xl">
            {formatCompactNumber(est.reachLow)}–{formatCompactNumber(est.reachHigh)}
            <span className="text-primary-foreground/70 ml-2 text-lg font-medium">vistas</span>
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-primary-foreground/70">Vistas verificadas pagadas</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular-nums">
              {formatNumber(est.paidViews)}
            </dd>
          </div>
          <div>
            <dt className="text-primary-foreground/70">Clips estimados</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular-nums">
              {formatNumber(est.clipsLow)}–{formatNumber(est.clipsHigh)}
            </dd>
          </div>
          <div>
            <dt className="text-primary-foreground/70">Para los cliperos</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular-nums">
              {formatUSD(est.clipperPoolCents)}
            </dd>
          </div>
          <div>
            <dt className="text-primary-foreground/70">Clipero gana por mil</dt>
            <dd className="text-brand mt-0.5 text-lg font-semibold tabular-nums">
              {formatUSD(est.clipperCpmCents)}
            </dd>
          </div>
        </dl>
        <p className="text-primary-foreground/60 text-xs">
          Estimación orientativa. Solo pagas las vistas que verifica la API oficial de TikTok; si
          sobra presupuesto al cerrar la campaña, te lo devolvemos.
        </p>
      </div>
    </div>
  );
}
