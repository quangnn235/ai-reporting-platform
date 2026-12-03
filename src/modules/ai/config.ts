import { z } from "zod";

export function aiLimits(env: Record<string, string | undefined>) {
  const cap = (value: string | undefined, fallback: number) => {
    if (value === undefined || value === "") return fallback;
    const parsed = z.coerce.number().int().min(0).safeParse(value);
    return parsed.success ? Math.min(parsed.data, fallback) : 0;
  };

  return {
    accountMonthly: cap(env.AI_ACCOUNT_MONTHLY_LIMIT, 10),
    systemMonthly: cap(env.AI_SYSTEM_MONTHLY_LIMIT, 300),
    providerDaily: cap(env.AI_PROVIDER_DAILY_LIMIT, 20),
    providerMinute: cap(env.AI_PROVIDER_MINUTE_LIMIT, 2),
  };
}

const settings = z.object({
  provider: z.literal("gemini"),
  model: z.string().regex(/^gemini-[a-z0-9][a-z0-9.-]{1,79}$/),
  plan: z.literal("free"),
});

export function aiConfig(env: Record<string, string | undefined>) {
  const parsed = settings.safeParse({
    provider: env.AI_PROVIDER,
    model: env.AI_MODEL,
    plan: env.AI_PROVIDER_PLAN || "free",
  });
  if (!parsed.success || env.AI_ALLOW_PAID === "true" || !env.SUPABASE_AI_SERVER_KEY?.trim()) return null;
  const key = env.AI_GEMINI_FREE_KEY?.trim();
  if (!key) return null;
  return {
    ...parsed.data, key, supabaseKey: env.SUPABASE_AI_SERVER_KEY.trim(),
    limits: aiLimits(env), inputRate: 0, outputRate: 0,
  };
}

export function estimateCost(config: { inputRate: number; outputRate: number }, input?: number, output?: number) {
  if (config.inputRate === 0 && config.outputRate === 0) return 0;
  if (input === undefined || output === undefined) return null;
  return (input * config.inputRate + output * config.outputRate) / 1_000_000;
}
