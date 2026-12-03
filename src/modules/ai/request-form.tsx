"use client";

import { useActionState } from "react";
import { requestNarrative } from "./actions";

export function RequestForm({ reportId }: { reportId: string }) {
  const [message, submit, pending] = useActionState(requestNarrative.bind(null, reportId), "");

  return <form action={submit} className="ai-request">
    <p>Gemini chỉ nhận tín hiệu tổng hợp đã làm thô. Tệp CSV, tên cột, giá trị từng ô và thông tin tài khoản ở lại ứng dụng.</p>
    <p>Google có thể sử dụng dữ liệu gửi qua dịch vụ Gemini miễn phí để cải thiện sản phẩm theo điều khoản áp dụng.</p>
    <label className="ai-consent"><input type="checkbox" name="consent" required /> Tôi đồng ý gửi tín hiệu thống kê này tới Gemini.</label>
    <button className="button" disabled={pending}>{pending ? "Đang tạo nhận xét…" : "Tạo nhận xét Gemini"}</button>
    {message && <p className="notice" role="status">{message}</p>}
  </form>;
}
