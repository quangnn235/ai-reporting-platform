import Link from "next/link";
import { formatDate } from "@/modules/reports/data";
import type { loadEditions } from "./data";

export function EditionList({ editions }: { editions: Awaited<ReturnType<typeof loadEditions>> }) {
  if (editions === null) return <p className="notice error" role="alert">Chưa đọc được các bản báo cáo đã lưu.</p>;
  if (!editions.length) return <p className="notice">Mở một kết quả phân tích và chọn Tạo bản báo cáo.</p>;
  return <ul className="card report-list">{editions.map((item) => <li key={item.id}>
    <Link href={"/reports/editions/" + item.id}><span className="report-name">{item.title}
      <small>{formatDate(item.updated_at)}</small>
    </span></Link>
  </li>)}</ul>;
}
