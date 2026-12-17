import {
  generateText as sdkGenerateText,
  type ModelMessage,
  type Output,
  type OutputInterface,
} from "ai";
import { MODEL_FLASH } from "@/lib/ai/const";
import { buildProviderOptions } from "@/lib/ai/buildProviderOptions";

type TextOutput = ReturnType<typeof Output.text>;

export type GenerateTextOptions<OUTPUT extends OutputInterface = TextOutput> = {
  /** Gateway model id; defaults to Flash. */
  model?: string;
  /** Anonymous production Gateway reporting dimensions. */
  gatewayTags?: string[];
  /** The system instruction. */
  instructions?: string;
  /** A text prompt, or a conversation as model messages (e.g. one carrying a file part). */
  prompt: string | ModelMessage[];
  temperature?: number;
  abortSignal?: AbortSignal;
  maxOutputTokens?: number;
  maxRetries?: number;
  /** Gemini thinking budget in tokens; omitted means the model's default. */
  thinkingBudget?: number;
  /** Gemini 3+ reasoning level, selected explicitly by the caller. */
  thinkingLevel?: "low";
  /** Explicit effort for Anthropic verification calls; omitted keeps the provider default. */
  anthropicEffort?: "low" | "medium" | "high";
  /** `Output.object({ schema })` for a reply parsed as JSON. */
  output?: OUTPUT;
};

/**
 * The one entry point for model calls. Routes through Vercel AI Gateway, which
 * reads `AI_GATEWAY_API_KEY` (or the deployment's OIDC token).
 *
 * @param options - The model, prompt and settings.
 * @returns The AI SDK's result.
 */
export function generateText<OUTPUT extends OutputInterface = TextOutput>(
  options: GenerateTextOptions<OUTPUT>,
) {
  const {
    model = MODEL_FLASH,
    instructions,
    prompt,
    temperature,
    thinkingBudget,
    thinkingLevel,
    anthropicEffort,
    output,
    abortSignal,
    maxOutputTokens,
    maxRetries,
  } = options;
  const reasoning = buildProviderOptions({ thinkingBudget, thinkingLevel, anthropicEffort });
  const providerOptions = options.gatewayTags?.length
    ? { ...reasoning, gateway: { tags: options.gatewayTags } }
    : reasoning;
  return sdkGenerateText({
    model,
    instructions,
    prompt,
    temperature,
    output,
    ...(abortSignal ? { abortSignal } : {}),
    ...(maxOutputTokens !== undefined ? { maxOutputTokens } : {}),
    ...(maxRetries !== undefined ? { maxRetries } : {}),
    ...(providerOptions ? { providerOptions } : {}),
  });
}
