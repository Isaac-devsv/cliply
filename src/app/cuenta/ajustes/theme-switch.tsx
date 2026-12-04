"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Theme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { setThemeAction } from "@/server/actions/preferences";

export function ThemeSwitch({ initial }: { initial: Theme }) {
  const router = useRouter();
  const [theme, setTheme] = useState<Theme>(initial);
  const [, startTransition] = useTransition();
  const on = theme === "dark";
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p id="theme-label" className="text-sm font-medium">
          Modo oscuro
        </p>
        <p className="text-muted-foreground text-xs">Se guarda en este navegador.</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby="theme-label"
        onClick={() => {
          const next: Theme = on ? "light" : "dark";
          setTheme(next);
          document.documentElement.classList.toggle("dark", next === "dark");
          document.documentElement.style.colorScheme = next;
          startTransition(async () => {
            await setThemeAction(next);
            router.refresh();
          });
        }}
        className={cn(
          "focus-visible:ring-ring inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors outline-none focus-visible:ring-2",
          on ? "bg-brand" : "bg-muted-foreground/30",
        )}
      >
        <span
          className={cn(
            "bg-background size-5 rounded-full shadow transition-transform",
            on && "translate-x-5",
          )}
        />
      </button>
    </div>
  );
}
