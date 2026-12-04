import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { aiModel, getAnthropic } from "./client";
import {
  MODERATION_SYSTEM_PROMPT,
  aiModerationOutputSchema,
  buildModerationUserText,
  type ModerationInput,
  type ModerationModel,
} from "./moderation";

/** Modelo real de moderación, o null sin API key (se aplican solo reglas). */
export function getModerationModel(): ModerationModel | null {
  const client = getAnthropic();
  if (!client) return null;

  const call = async (input: ModerationInput, withImage: boolean) => {
    const text = buildModerationUserText({
      ...input,
      video: { ...input.video, thumbnailUrl: withImage ? input.video.thumbnailUrl : null },
    });
    const content: Anthropic.Beta.BetaContentBlockParam[] = [];
    if (withImage && input.video.thumbnailUrl) {
      content.push({ type: "image", source: { type: "url", url: input.video.thumbnailUrl } });
    }
    content.push({ type: "text", text });
    const res = await client.beta.messages.parse({
      model: aiModel(),
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: betaZodOutputFormat(aiModerationOutputSchema) },
      system: MODERATION_SYSTEM_PROMPT,
      messages: [{ role: "user", content }],
    });
    if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") return null;
    return res.parsed_output ?? null;
  };

  return async (input) => {
    const hasImage = Boolean(input.video.thumbnailUrl?.startsWith("https://"));
    try {
      return await call(input, hasImage);
    } catch (e) {
      // Las miniaturas de TikTok caducan; si la imagen no se puede descargar, reintentamos sin ella.
      if (hasImage && e instanceof Anthropic.BadRequestError) return call(input, false);
      throw e;
    }
  };
}
