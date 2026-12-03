import { formatDate } from "@/modules/reports/data";
import { readAiState } from "./server";
import { RequestForm } from "./request-form";

const pastMessage = {
  pending: "Yêu cầu nhận xét đang xử lý. Tải lại trang để kiểm tra, hoặc thử lại sau hai phút nếu chưa thấy kết quả.",
  rate_limited: "Gemini báo hết hạn mức. Báo cáo thống kê vẫn khả dụng.",
  timeout: "Yêu cầu Gemini trước đó hết thời gian chờ.",
  invalid_output: "Phản hồi Gemini trước đó không đạt kiểm tra định dạng.",
  provider_error: "Lần gọi Gemini gần nhất gặp lỗi.",
  succeeded: "",
};

const costFormat = new Intl.NumberFormat("vi-VN", {
  style: "currency", currency: "USD", maximumFractionDigits: 8,
});
const number = new Intl.NumberFormat("vi-VN");

export async function AiPanel({ reportId, enoughData }: { reportId: string; enoughData: boolean }) {
  const state = await readAiState(reportId);
  const narrative = state.attempt?.narrative;
  const used = state.usage?.calls ?? 0;
  const exhausted = used >= state.limits.accountMonthly;
  const paused = state.limits.systemMonthly === 0 || state.limits.providerDaily === 0 || state.limits.providerMinute === 0;

  return <section className="card panel report-section">
    <div className="ai-heading"><h2>Nhận xét và khuyến nghị</h2>
      <span className="mode-label">{narrative ? "Chế độ AI" : "Chế độ thống kê"}</span>
    </div>
    <div className="no-print">
      <p className="muted">{state.configured ? `Gemini ${state.plan === "paid" ? "Paid" : "Free"} · ${state.model}`
        : "Gemini chưa được bật hoặc thiếu cấu hình máy chủ."}</p>
      {state.usage && <p>
        Lượt AI tháng này (UTC) <strong>{number.format(used)} / {number.format(state.limits.accountMonthly)}</strong>
        {" · "}Token vào {state.usage.inputTokens === null ? "—" : number.format(state.usage.inputTokens)}
        {" · "}Token ra {state.usage.outputTokens === null ? "—" : number.format(state.usage.outputTokens)}
        {" · "}Chi phí ước tính {state.usage.estimatedUsd === null ? "—" : costFormat.format(state.usage.estimatedUsd)}
        {state.usage.unknownCosts > 0 && <> ({state.usage.unknownCosts} lượt chưa có ước tính)</>}
      </p>}
      {state.attempt && pastMessage[state.attempt.status] && <p className="notice">{pastMessage[state.attempt.status]}</p>}
    </div>
    {narrative && state.attempt ? <>
      <p className="muted">Tạo ngày {formatDate(state.attempt.created_at)} bằng {state.attempt.model}.</p>
      <h3 className="narrative-heading">Tổng kết của AI</h3>
      <p>{narrative.summary}</p>
      {([
        ["Nhận định của AI", narrative.interpretations],
        ["Giả thuyết cần kiểm chứng", narrative.hypotheses],
        ["Khuyến nghị hành động", narrative.actions],
      ] as const).map(([label, items]) => <div key={label}>
        <h3 className="narrative-heading">{label}</h3>
        {items.length > 0 ? <ul className="requirements">{items.map((item, index) => <li key={index}>{item}</li>)}</ul>
          : <p className="muted">Không có nội dung cho mục này.</p>}
      </div>)}
    </> : <div className="no-print">
      {!state.reachable ? <p className="notice">Chưa đọc được trạng thái hoặc hạn mức AI. Kết quả thống kê vẫn khả dụng.</p>
        : !enoughData ? <p className="notice">Cần ít nhất 20 dòng trước khi chia sẻ tín hiệu thống kê với Gemini.</p>
        : exhausted ? <p className="notice">Tài khoản đã hết lượt gọi AI trong tháng.</p>
        : paused ? <p className="notice">Máy chủ đã tạm dừng các lượt gọi AI.</p>
        : state.configured && !state.pending ? <RequestForm reportId={reportId} /> : null}
    </div>}
  </section>;
}
