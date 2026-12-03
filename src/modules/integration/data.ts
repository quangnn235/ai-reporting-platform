import "server-only";

import { z } from "zod";
import { requireSession } from "@/modules/auth/server";
import { authKinds, configurationSchema, sourceTypes } from "./schema";

const metadata = z.object({
  id: z.uuid(), name: z.string(), source_type: z.enum(sourceTypes), status: z.enum(["ready", "disconnected"]),
  last_sync: z.string().nullable(), row_count: z.number().nullable(),
});

function sourceRecord(data: unknown) {
  return metadata.extend({
    authentication: z.enum(authKinds), configuration: configurationSchema,
  }).parse(data);
}

export async function loadSources() {
  const { supabase, user } = await requireSession();
  const { data, error } = await supabase.from("data_sources")
    .select("id,name,source_type,status,last_sync,row_count")
    .eq("user_id", user.id).order("updated_at", { ascending: false }).limit(30);
  return error ? null : metadata.array().parse(data);
}

export async function loadSource(id: string) {
  const { supabase, user } = await requireSession();
  if (!z.uuid().safeParse(id).success) return null;
  const { data, error } = await supabase.from("data_sources")
    .select("id,name,source_type,status,last_sync,row_count,authentication,configuration")
    .eq("id", id).eq("user_id", user.id).maybeSingle();
  if (error) throw new Error("Không thể đọc nguồn dữ liệu.");
  return data ? sourceRecord(data) : null;
}

export async function loadSyncs(id: string) {
  const { supabase, user } = await requireSession();
  const { data, error } = await supabase.from("source_syncs").select("id,report_id,status,error_code,created_at")
    .eq("source_id", id).eq("user_id", user.id).order("created_at", { ascending: false }).limit(30);
  return error ? null : z.array(z.object({
    id: z.uuid(), report_id: z.uuid().nullable(), status: z.enum(["success", "failed"]),
    error_code: z.string().nullable(), created_at: z.string(),
  })).parse(data);
}
