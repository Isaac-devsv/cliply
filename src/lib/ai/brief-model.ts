import "server-only";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { BriefModel } from "./brief";
import { BRIEF_SYSTEM_PROMPT, aiBriefOutputSchema, buildBriefUserMessage } from "./brief";
import { aiModel, getAnthropic } from "./client";

/** Modelo real de Anthropic para el Brief Builder, o null si no hay API key. */
export function getBriefModel(): BriefModel | null {
  const client = getAnthropic();
  if (!client) return null;
  return async (req) => {
    const res = await client.beta.messages.parse({
      model: aiModel(),
      max_tokens: 16000,
      // Si el modelo declina, la API reintenta con un modelo de respaldo dentro de la misma llamada.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: betaZodOutputFormat(aiBriefOutputSchema) },
      system: BRIEF_SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildBriefUserMessage(req) }],
    });
    if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") return null;
    return res.parsed_output ?? null;
  };
}
