import "server-only";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { aiModel, getAnthropic } from "./client";
import {
  SUMMARY_SYSTEM_PROMPT,
  aiSummaryOutputSchema,
  buildSummaryUserMessage,
  type SummaryModel,
} from "./summary";

/** Modelo real para el resumen de campaña, o null sin API key. */
export function getSummaryModel(): SummaryModel | null {
  const client = getAnthropic();
  if (!client) return null;
  return async (input) => {
    const res = await client.beta.messages.parse({
      model: aiModel(),
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(aiSummaryOutputSchema) },
      system: SUMMARY_SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildSummaryUserMessage(input) }],
    });
    if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") return null;
    return res.parsed_output ?? null;
  };
}
