"use server";

import { redirect } from "next/navigation";
import { requireSession } from "@/modules/auth/server";
import { validateUpload } from "@/modules/processing/schema";
import { profileCsv } from "@/modules/processing/python";

export async function uploadReport(_: string, form: FormData) {
  const { supabase } = await requireSession();
  const file = form.get("file");
  if (!validateUpload(file)) return "Chọn tệp .csv hợp lệ, dung lượng tối đa 2 MB.";

  let profile;
  try {
    profile = await profileCsv(Buffer.from(await file.arrayBuffer()));
  } catch (error) {
    return error instanceof Error && error.message === "invalid_csv"
      ? "CSV không hợp lệ. Kiểm tra UTF-8, hàng tiêu đề, số cột và số dòng."
      : "Chưa thể xử lý tệp. Hãy thử lại hoặc liên hệ quản trị viên.";
  }

  const { data, error } = await supabase.rpc("create_report", {
    source_name_input: file.name,
    profile_input: profile,
  });
  if (error?.message === "monthly_report_limit") return "Bạn đã dùng hết hạn mức báo cáo của tháng này.";
  if (error || typeof data !== "string") return "Không thể lưu báo cáo. Vui lòng thử lại.";
  redirect("/analysis/" + data);
}
