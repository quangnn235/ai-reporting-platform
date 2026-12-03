import "server-only";

import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { supabaseConfig } from "@/modules/auth/config";
import { requireSession } from "@/modules/auth/server";
import { aiConfig, aiLimits, estimateCost } from "./config";
import { GeminiProvider } from "./gemini";
import type { AiPayload } from "./payload";
import { narrativeSchema } from "./provider";
import { reservationSchema, runAnalysis } from "./run";

const usageSchema = z.object({
  calls: z.number().int().nonnegative(),
  inputTokens: z.number().int().nonnegative().nullable(),
  outputTokens: z.number().int().nonnegative().nullable(),
  estimatedUsd: z.number().nonnegative().nullable(),
  unknownCosts: z.number().int().nonnegative(),
});

const attemptSchema = z.object({
  status: z.enum(["succeeded", "pending", "rate_limited", "provider_error", "timeout", "invalid_output"]),
  narrative: narrativeSchema.nullable(), model: z.string(), provider: z.string(),
  created_at: z.iso.datetime({ offset: true }), plan: z.enum(["free", "paid"]),
});

export async function readAiState(reportId: string) {
  const { supabase } = await requireSession();
  const [usage, latest] = await Promise.all([
    supabase.rpc("my_ai_usage"),
    supabase.from("ai_usage").select("status,narrative,model,provider,created_at,plan")
      .eq("report_id", reportId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const config = aiConfig(process.env);
  const stats = usageSchema.safeParse(usage.data);
  const attempt = attemptSchema.safeParse(latest.data);

  return {
    configured: Boolean(config),
    model: config?.model,
    plan: config?.plan,
    limits: aiLimits(process.env),
    reachable: !usage.error && !latest.error && stats.success && (!latest.data || attempt.success),
    usage: stats.success ? stats.data : null,
    attempt: attempt.success ? attempt.data : null,
    pending: attempt.success && attempt.data.status === "pending" &&
      Date.now() - new Date(attempt.data.created_at).valueOf() < 120_000,
  };
}


export async function generateReportNarrative(ownerId: string, reportId: string, payload: AiPayload) {
  const config = aiConfig(process.env);
  const supabase = supabaseConfig();
  if (!config || !supabase) return "disabled";

  const admin = createClient(supabase.url, config.supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });

  try {
    return await runAnalysis(payload, new GeminiProvider(config.key, config.model), {
      async reserve() {
        const { data, error } = await admin.rpc("reserve_ai_call", {
          owner_input: ownerId, report_input: reportId, provider_input: config.provider,
          model_input: config.model, plan_input: config.plan, account_monthly_input: config.limits.accountMonthly,
          system_monthly_input: config.limits.systemMonthly, provider_daily_input: config.limits.providerDaily,
          provider_minute_input: config.limits.providerMinute,
        });
        if (error) throw new Error("reservation_failed");
        return reservationSchema.parse(data);
      },
      async finish(id, result) {
        const { data, error } = await admin.from("ai_usage").update({
          status: result.status, input_tokens: result.inputTokens ?? null,
          output_tokens: result.outputTokens ?? null,
          estimated_usd: estimateCost(config, result.inputTokens, result.outputTokens),
          narrative: result.narrative ?? null, finished_at: new Date().toISOString(),
        }).eq("id", id).eq("user_id", ownerId).eq("report_id", reportId).eq("status", "pending")
          .select("id").maybeSingle();
        if (error || !data) throw new Error("settlement_failed");
      },
    });
  } catch {
    return "unavailable";
  }
}
