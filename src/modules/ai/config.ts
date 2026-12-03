import { z } from "zod";

export function aiLimits(env: Record<string, string | undefined>) {
  const cap = (value: string | undefined, fallback: number, maximum: number) => {
    if (value === undefined || value === "") return fallback;
    const parsed = z.coerce.number().int().min(0).max(maximum).safeParse(value);
    return parsed.success ? parsed.data : 0;
  };

  return {
    accountMonthly: cap(env.AI_ACCOUNT_MONTHLY_LIMIT, 10, 100_000),
    systemMonthly: cap(env.AI_SYSTEM_MONTHLY_LIMIT, 300, 1_000_000),
    providerDaily: cap(env.AI_PROVIDER_DAILY_LIMIT, 20, 100_000),
    providerMinute: cap(env.AI_PROVIDER_MINUTE_LIMIT, 2, 100_000),
  };
}

const settings = z.object({
  provider: z.literal("gemini"),
  model: z.string().regex(/^gemini-[a-z0-9][a-z0-9.-]{1,79}$/),
  plan: z.enum(["free", "paid"]),
});

export function aiConfig(env: Record<string, string | undefined>) {
  const parsed = settings.safeParse({
    provider: env.AI_PROVIDER,
    model: env.AI_MODEL,
    plan: env.AI_PROVIDER_PLAN || "free",
  });
  if (!parsed.success || !env.SUPABASE_AI_SERVER_KEY?.trim()) return null;
  const { plan } = parsed.data;
  if (plan === "paid" && env.AI_ALLOW_PAID !== "true") return null;
  const key = (plan === "paid" ? env.AI_GEMINI_PAID_KEY : env.AI_GEMINI_FREE_KEY)?.trim();
  if (!key) return null;

  const rate = z.coerce.number().positive();
  const input = rate.safeParse(env.AI_INPUT_USD_PER_MILLION);
  const output = rate.safeParse(env.AI_OUTPUT_USD_PER_MILLION);
  if (plan === "paid" && (!input.success || !output.success)) return null;
  return {
    ...parsed.data, key, supabaseKey: env.SUPABASE_AI_SERVER_KEY.trim(), limits: aiLimits(env),
    inputRate: plan === "paid" && input.success ? input.data : 0,
    outputRate: plan === "paid" && output.success ? output.data : 0,
  };
}

export function estimateCost(config: { inputRate: number; outputRate: number }, input?: number, output?: number) {
  if (config.inputRate === 0 && config.outputRate === 0) return 0;
  if (input === undefined || output === undefined) return null;
  return (input * config.inputRate + output * config.outputRate) / 1_000_000;
}
