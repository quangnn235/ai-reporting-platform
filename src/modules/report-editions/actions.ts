"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireSession } from "@/modules/auth/server";
import { loadReport } from "@/modules/reports/data";
import { defaultSettings, editionSettings, notes, regenerateSettings } from "./schema";

const editionPath = (id: string) => "/reports/editions/" + id;

export async function createEdition(reportId: string) {
  const { supabase } = await requireSession();
  const result = await loadReport(reportId);
  if (result.status !== "ok") redirect("/reports?edition=missing");

  const { report } = result;
  const settings = defaultSettings(report.source_name, report.profile.processing?.metadata.domain ?? "general");
  const { data, error } = await supabase.from("report_editions")
    .insert({ report_id: report.id, settings }).select("id").single();
  if (error || !data) redirect("/reports?edition=" + (error?.message === "report_edition_limit" ? "limit" : "error"));
  revalidatePath("/reports");
  redirect(editionPath(data.id));
}

export async function updateEdition(id: string, _: string, form: FormData) {
  const { supabase, user } = await requireSession();
  if (!z.uuid().safeParse(id).success) return "Không tìm thấy bản báo cáo.";
  const revision = z.coerce.number().int().min(0).safeParse(form.get("revision"));
  const intent = z.enum(["save", "all", ...notes]).safeParse(form.get("intent") ?? "save");
  const overrides = Object.fromEntries(notes.flatMap((section) => {
    const value = form.get(section);
    return typeof value === "string" && value.trim() ? [[section, value]] : [];
  }));
  const settings = editionSettings.safeParse({
    title: form.get("title"), domain: form.get("domain"), periodStart: form.get("periodStart"),
    periodEnd: form.get("periodEnd"), goal: form.get("goal"), audience: form.get("audience"),
    detail: form.get("detail"), language: form.get("language"), visible: form.getAll("visible"), overrides,
  });
  if (!settings.success || !revision.success || !intent.success) {
    return "Kiểm tra tên báo cáo, hai ngày hợp lệ theo thứ tự, độ dài nội dung và chọn ít nhất một mục.";
  }

  const next = intent.data === "save" ? settings.data : regenerateSettings(settings.data, intent.data);
  const { data, error } = await supabase.from("report_editions").update({ settings: next })
    .eq("id", id).eq("user_id", user.id).eq("revision", revision.data).select("id").maybeSingle();
  if (error) return "Không lưu được bản báo cáo. Vui lòng thử lại.";
  if (!data) return "Bản báo cáo đã thay đổi hoặc không còn khả dụng. Tải lại trước khi lưu.";
  revalidatePath("/reports");
  revalidatePath(editionPath(id));
  return intent.data === "save" ? "Đã lưu bản báo cáo." : "Đã tạo lại nội dung từ dữ liệu đã lưu.";
}

export async function deleteEdition(id: string, form: FormData) {
  const { supabase, user } = await requireSession();
  if (!z.uuid().safeParse(id).success) redirect("/reports?edition=missing");
  if (form.get("confirm") !== "on") redirect(editionPath(id));
  const { data, error } = await supabase.from("report_editions").delete()
    .eq("id", id).eq("user_id", user.id).select("id").maybeSingle();
  revalidatePath("/reports");
  redirect("/reports?edition=" + (error || !data ? "error" : "deleted"));
}
