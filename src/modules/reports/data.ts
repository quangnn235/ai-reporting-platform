import { z } from "zod";
import { requireSession } from "@/modules/auth/server";
import { profileSchema } from "@/modules/processing/schema";
import { utcMonthStart } from "@/modules/usage/limits";

const reportMetadata = z.object({
  id: z.uuid(),
  source_name: z.string(),
  created_at: z.iso.datetime({ offset: true }),
});

export type ReportMetadata = z.infer<typeof reportMetadata>;

export async function loadReports() {
  const { supabase } = await requireSession();
  const [reports, usage] = await Promise.all([
    supabase.from("reports").select("id, source_name, created_at").order("created_at", { ascending: false }).limit(100),
    supabase.from("reports").select("*", { count: "exact", head: true }).gte("created_at", utcMonthStart()),
  ]);
  if (reports.error || usage.error) return null;

  const parsed = reportMetadata.array().safeParse(reports.data);
  return parsed.success ? { reports: parsed.data, used: usage.count ?? 0 } : null;
}

export async function loadReport(id: string) {
  if (!z.uuid().safeParse(id).success) return { status: "missing" } as const;
  const { supabase } = await requireSession();
  const { data, error } = await supabase.from("reports")
    .select("id, source_name, created_at, profile").eq("id", id).maybeSingle();
  if (error) return { status: "error" } as const;
  if (!data) return { status: "missing" } as const;
  const parsed = reportMetadata.extend({ profile: profileSchema }).safeParse(data);
  return parsed.success ? { status: "ok", report: parsed.data } as const : { status: "error" } as const;
}

export function formatDate(date: string) {
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(date));
}
