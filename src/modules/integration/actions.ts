"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireSession } from "@/modules/auth/server";
import { discoverDataset, processDataset } from "@/modules/processing/python";
import { authKinds, configurationSchema, sourceTypes, type Discovery } from "./schema";
import { ConnectorError, connectors, verifyEndpoint } from "./connectors";
import { loadSource } from "./data";
import { getPreview, invalidatePreviews, permitApi, removePreview, storePreview } from "./preview-cache";

const route = (id: string) => "/sources/" + id;
const nameSchema = z.string().trim().min(1).max(100);
type Message = { error: string };
type Preview = Message | { data: Discovery; token: string };

function configInput(form: FormData, type: (typeof sourceTypes)[number], mapping: unknown[]) {
  const get = (name: string) => String(form.get(name) ?? "").trim();
  return configurationSchema.safeParse({
    sheet: type === "xlsx" ? get("sheet") || undefined : undefined,
    range: type === "xlsx" ? get("range") || undefined : undefined,
    mapping,
    recordKey: type === "rest" ? undefined : get("recordKey") || undefined,
    processing: { domain: get("domain") || "general", cleaning: get("cleaning") || "keep", groupBy: "" },
    rest: type === "rest" ? {
      endpoint: get("endpoint"), method: get("method"), recordsPath: get("recordsPath"),
      pageParameter: get("pageParameter"), pages: Number(get("pages") || 1),
    } : undefined,
  });
}

function hostAllowed(rest: NonNullable<z.infer<typeof configurationSchema>["rest"]>) {
  try {
    verifyEndpoint(rest.endpoint, process.env.DATA_CONNECTOR_HOSTS, rest.method, process.env.DATA_CONNECTOR_POST_HOSTS);
    return true;
  } catch {
    return false;
  }
}

export async function createSource(_: string, form: FormData) {
  const { supabase } = await requireSession();
  const type = z.enum(sourceTypes).safeParse(form.get("type"));
  const name = nameSchema.safeParse(form.get("name"));
  if (!type.success || !name.success) return "Nhập tên và chọn định dạng hợp lệ.";
  const config = configInput(form, type.data, []);
  const auth = z.enum(authKinds).safeParse(form.get("authentication") ?? "none");
  if (!config.success || !auth.success || (config.data.rest && !hostAllowed(config.data.rest))) {
    return "Cấu hình chưa hợp lệ hoặc máy chủ chưa cho phép địa chỉ REST này.";
  }
  const { data, error } = await supabase.from("data_sources").insert({
    name: name.data, source_type: type.data, configuration: config.data,
    authentication: type.data === "rest" ? auth.data : "none",
  }).select("id").single();
  if (error || !data) return error?.message === "source_limit" ? "Đã đạt giới hạn 30 nguồn." : "Không thể lưu nguồn.";
  revalidatePath("/sources");
  redirect(route(data.id));
}

export async function updateSource(id: string, _: string, form: FormData) {
  const { user, supabase } = await requireSession();
  const source = await loadSource(id);
  if (!source) return "Không tìm thấy nguồn.";
  const name = nameSchema.safeParse(form.get("name"));
  const auth = z.enum(authKinds).safeParse(form.get("authentication") ?? "none");
  const fields = form.getAll("source");
  const targets = form.getAll("target");
  const types = form.getAll("conversion");
  const mapping = fields.map((field, index) => ({ source: field, target: targets[index], type: types[index] }));
  const config = configInput(form, source.source_type, mapping);
  if (!name.success || !auth.success || !config.success || (config.data.rest && !hostAllowed(config.data.rest))) {
    return "Kiểm tra cấu hình kết nối và ánh xạ.";
  }
  const { error } = await supabase.from("data_sources")
    .update({ name: name.data, configuration: config.data, authentication: source.source_type === "rest" ? auth.data : "none" })
    .eq("id", id).eq("user_id", user.id);
  if (error) return "Không lưu được cấu hình.";
  invalidatePreviews(user.id, id);
  revalidatePath(route(id));
  revalidatePath("/sources");
  return "Đã lưu cấu hình. Hãy xem trước lại trước khi nhập.";
}

export async function previewSource(id: string, _: Preview | null, form: FormData): Promise<Preview> {
  const { user, supabase } = await requireSession();
  const source = await loadSource(id);
  if (!source || source.status !== "ready") return { error: "Nguồn không hoạt động." };

  try {
    if (source.source_type === "rest" && !permitApi(user.id)) throw new ConnectorError("rate_limited");
    const payload = await connectors[source.source_type].fetchData({
      type: source.source_type, configuration: source.configuration, authentication: source.authentication, form,
    });
    const data = await discoverDataset(payload.bytes, payload.format, { ...source.configuration, splitAt: payload.splitAt });
    return { data, token: storePreview(user.id, id, JSON.stringify(source.configuration), payload) };
  } catch (error) {
    const code = error instanceof ConnectorError ? error.code : "invalid_data";
    await supabase.rpc("record_source_sync", {
      source_input: id, configuration_input: source.configuration, fingerprint_input: null,
      profile_input: null, error_input: code,
    });
    revalidatePath(route(id));
    return { error: error instanceof ConnectorError ? ({
      connection_failed: "Không kết nối được máy chủ HTTPS đã cho phép hoặc máy chủ từ chối yêu cầu.",
      timeout: "Nguồn API không trả lời trong 8 giây.",
      rate_limited: "Đã chạm giới hạn gọi API. Hãy thử lại sau.",
      invalid_data: "Tệp hoặc phản hồi API không đúng định dạng hay vượt giới hạn.",
    }[code]) : error instanceof Error && (/^(Dòng |Cột ánh xạ|Ghép tệp)/.test(error.message))
      ? error.message : "Dữ liệu lỗi. Kiểm tra tiêu đề, số cột, kiểu tệp hoặc vùng Excel." };
  }
}

export async function syncSource(id: string, _: string, form: FormData) {
  const { user, supabase } = await requireSession();
  const source = await loadSource(id);
  if (!source || source.status !== "ready") return "Nguồn không hoạt động.";
  const token = String(form.get("preview") ?? "");
  const config = JSON.stringify(source.configuration);
  const payload = getPreview(token, user.id, id, config);
  if (!payload) return "Bản xem trước đã hết hạn hoặc cấu hình đã thay đổi. Vui lòng xem trước lại.";

  let code = "invalid_data";
  try {
    const profile = await processDataset(payload.bytes, payload.format, source.configuration.processing, { ...source.configuration, splitAt: payload.splitAt });
    const fingerprint = createHash("sha256").update(payload.bytes).update("\0").update(String(payload.splitAt ?? "")).update("\0").update(config).digest("hex");
    const { data, error } = await supabase.rpc("record_source_sync", {
      source_input: id, configuration_input: source.configuration, fingerprint_input: fingerprint, profile_input: profile,
    });
    if (error || typeof data !== "string") {
      if (error?.message === "monthly_report_limit") code = "report_limit";
      throw new Error("sync");
    }
    removePreview(token);
    revalidatePath(route(id));
    revalidatePath("/sources");
    revalidatePath("/reports");
    return "Đã đồng bộ. Mở báo cáo nguồn trong lịch sử bên dưới.";
  } catch (error) {
    if (error instanceof Error && error.message === "domain_selection_required") code = "domain_required";
    await supabase.rpc("record_source_sync", {
      source_input: id, configuration_input: source.configuration, fingerprint_input: null, profile_input: null, error_input: code,
    });
    revalidatePath(route(id));
    if (code === "report_limit") return "Đã đạt hạn mức báo cáo tháng này.";
    if (code === "domain_required") return "Không đủ tín hiệu nhận diện. Hãy chọn lĩnh vực thủ công.";
    return "Không nhập được dữ liệu. Kiểm tra nội dung tệp và xem trước lại.";
  }
}

export async function manageSource(id: string, form: FormData) {
  const { user, supabase } = await requireSession();
  if (!z.uuid().safeParse(id).success) return;
  const intent = form.get("intent");
  if (intent === "delete" && form.get("confirm") === "on") {
    const { error } = await supabase.from("data_sources").delete().eq("id", id).eq("user_id", user.id);
    if (!error) {
      invalidatePreviews(user.id, id);
      revalidatePath("/sources");
      redirect("/sources");
    }
  }
  if (intent === "disconnect" || intent === "reconnect") {
    invalidatePreviews(user.id, id);
    await supabase.from("data_sources").update({ status: intent === "disconnect" ? "disconnected" : "ready" })
      .eq("id", id).eq("user_id", user.id);
  }
  revalidatePath(route(id));
  revalidatePath("/sources");
}
