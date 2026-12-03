"use server";

import { redirect } from "next/navigation";
import { requireSession } from "@/modules/auth/server";
import { uploadFormat, validateUpload } from "@/modules/processing/schema";
import { processDataset } from "@/modules/processing/python";
import { processingOptions } from "@/modules/processing/result";

export async function uploadReport(_: string, form: FormData) {
  const { supabase } = await requireSession();
  const file = form.get("file");
  if (!validateUpload(file)) return "Chọn tệp CSV, XLSX hoặc JSON hợp lệ, dung lượng tối đa 2 MB.";
  const format = uploadFormat(file.name);
  if (!format) return "Định dạng tệp chưa được hỗ trợ.";

  const options = processingOptions.safeParse({
    cleaning: form.get("cleaning") ?? "keep",
    domain: form.get("domain") ?? "general",
    groupBy: form.get("groupBy") ?? "",
  });
  if (!options.success) return "Kiểm tra lại các lựa chọn xử lý dữ liệu.";

  let profile;
  try {
    profile = await processDataset(Buffer.from(await file.arrayBuffer()), format, options.data);
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "invalid_csv") return format === "csv"
        ? "CSV không hợp lệ. Kiểm tra UTF-8, hàng tiêu đề, số cột và số dòng."
        : "Tệp không hợp lệ. Kiểm tra cấu trúc dữ liệu và giới hạn của định dạng.";
      if (error.message === "invalid_processing_options") return "Cột phân nhóm không hợp lệ hoặc không còn dòng sau khi làm sạch.";
      if (error.message === "domain_selection_required") return "Chưa đủ tín hiệu để nhận diện lĩnh vực. Hãy chọn lĩnh vực phù hợp hoặc Dùng chung, rồi thử lại.";
      if (error.message === "worker_busy") return "Hệ thống đang xử lý nhiều tệp. Vui lòng thử lại sau.";
      if (error.message === "profile_too_large") return "Kết quả vượt giới hạn lưu. Giảm số cột hoặc bỏ phân nhóm rồi thử lại.";
    }
    return "Chưa thể xử lý tệp. Hãy thử lại hoặc liên hệ quản trị viên.";
  }

  const { data, error } = await supabase.rpc("create_report", {
    source_name_input: file.name,
    profile_input: profile,
  });
  if (error?.message === "monthly_report_limit") return "Bạn đã dùng hết hạn mức báo cáo của tháng này.";
  if (error || typeof data !== "string") return "Không thể lưu báo cáo. Vui lòng thử lại.";
  redirect("/analysis/" + data);
}
