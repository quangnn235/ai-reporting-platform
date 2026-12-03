import { z } from "zod";
import type { AiPayload } from "./payload";

const list = z.array(z.string().trim().min(1).max(450)).max(4);

export const narrativeSchema = z.object({
  summary: z.string().trim().min(1).max(700),
  interpretations: list,
  hypotheses: list,
  actions: list,
}).strict();

export type Narrative = z.infer<typeof narrativeSchema>;
export type ProviderStatus = "succeeded" | "rate_limited" | "provider_error" | "timeout" | "invalid_output";

export type ProviderResult = {
  status: ProviderStatus;
  narrative?: Narrative;
  inputTokens?: number;
  outputTokens?: number;
};

export interface AiProvider {
  generate(data: AiPayload): Promise<ProviderResult>;
}
