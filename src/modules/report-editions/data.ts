import "server-only";

import { z } from "zod";
import { requireSession } from "@/modules/auth/server";
import { loadReport } from "@/modules/reports/data";
import { narrativeSchema } from "@/modules/ai/provider";
import { editionSettings } from "./schema";
import { generateEdition } from "./engine";

const editionRecord = z.object({
  id: z.uuid(), report_id: z.uuid(), settings: editionSettings,
  created_at: z.iso.datetime({ offset: true }), updated_at: z.iso.datetime({ offset: true }),
  revision: z.number().int().nonnegative(),
});

export async function loadEditions(limit = 40) {
  const { supabase, user } = await requireSession();
  const { data, error } = await supabase.from("report_editions")
    .select("id, title:settings->>title, updated_at").eq("user_id", user.id)
    .order("updated_at", { ascending: false }).limit(limit);
  if (error) return null;
  const parsed = z.array(z.object({
    id: z.uuid(), title: z.string(), updated_at: z.iso.datetime({ offset: true }),
  })).safeParse(data);
  return parsed.success ? parsed.data : null;
}

export async function loadEdition(id: string) {
  const { supabase, user } = await requireSession();
  if (!z.uuid().safeParse(id).success) return { status: "missing" } as const;
  const { data, error } = await supabase.from("report_editions")
    .select("id, report_id, settings, created_at, updated_at, revision")
    .eq("user_id", user.id).eq("id", id).maybeSingle();
  if (error) return { status: "error" } as const;
  if (!data) return { status: "missing" } as const;

  const edition = editionRecord.safeParse(data);
  if (!edition.success) return { status: "error" } as const;
  const [source, ai] = await Promise.all([
    loadReport(edition.data.report_id),
    supabase.from("ai_usage").select("narrative").eq("user_id", user.id)
      .eq("report_id", edition.data.report_id).eq("status", "succeeded").eq("plan", "free").eq("provider", "gemini")
      .limit(1).maybeSingle(),
  ]);
  if (source.status !== "ok") return source;
  const narrative = narrativeSchema.safeParse(ai.data?.narrative);
  return {
    status: "ok", edition: edition.data, source: source.report,
    report: generateEdition(source.report.profile, edition.data.settings, narrative.success ? narrative.data : null),
  } as const;
}
