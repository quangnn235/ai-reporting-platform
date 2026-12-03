"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/modules/auth/server";
import { loadReport } from "@/modules/reports/data";
import { aiPayload } from "./payload";
import { generateReportNarrative } from "./server";

export async function requestNarrative(id: string, _: string, form: FormData) {
  const { user } = await requireSession();
  if (form.get("consent") !== "on") return "Cần xác nhận việc chia sẻ tín hiệu thống kê trước khi gọi Gemini.";

  const result = await loadReport(id);
  if (result.status !== "ok") return "Không truy cập được báo cáo. Chưa gửi dữ liệu tới Gemini.";
  const payload = aiPayload(result.report.profile);
  if (!payload) return "Chế độ thống kê. Báo cáo cần ít nhất 20 dòng để gửi tín hiệu tổng hợp.";

  const outcome = await generateReportNarrative(user.id, result.report.id, payload);
  revalidatePath("/analysis/" + result.report.id);
  switch (outcome) {
    case "succeeded":
    case "already_done": return "Đã lưu nhận xét AI cho báo cáo này.";
    case "pending": return "Một yêu cầu cho báo cáo này đang chạy. Làm mới trang để kiểm tra kết quả.";
    case "account_limit": return "Chế độ thống kê. Tài khoản đã hết lượt AI tháng này.";
    case "system_limit": return "Chế độ thống kê. Hệ thống đã hết lượt AI tháng này.";
    case "provider_limit":
    case "rate_limited": return "Chế độ thống kê. Đã chạm hạn mức Gemini. Báo cáo vẫn được lưu.";
    case "timeout": return "Chế độ thống kê. Gemini phản hồi quá thời gian cho phép.";
    case "invalid_output": return "Chế độ thống kê. Phản hồi Gemini không đạt kiểm tra định dạng.";
    case "disabled": return "Chế độ thống kê. Máy chủ chưa bật Gemini.";
    default: return "Chế độ thống kê. Dịch vụ AI đang không khả dụng.";
  }
}
