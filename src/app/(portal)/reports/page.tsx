import Link from "next/link";
import { EditionList } from "@/modules/report-editions/list";
import { loadEditions } from "@/modules/report-editions/data";
import { ReportList } from "@/components/report-list";
import { loadReports } from "@/modules/reports/data";

export const metadata = { title: "Lịch sử báo cáo" };

export default async function Reports({ searchParams }: { searchParams: Promise<{ edition?: string }> }) {
  const [data, editions, query] = await Promise.all([loadReports(), loadEditions(), searchParams]);
  return <>
    <header className="workspace-head"><div><h1>Lịch sử báo cáo</h1><p>Bản báo cáo đã chỉnh sửa và dữ liệu nguồn gần đây.</p></div>
      <Link href="/upload" className="button">Tạo báo cáo mới</Link></header>
    {query.edition === "deleted" && <p role="status" className="notice">Đã xóa bản báo cáo.</p>}
    {query.edition === "limit" && <p role="alert" className="notice error">Đã đạt giới hạn 40 bản báo cáo đã lưu.</p>}
    {(query.edition === "missing" || query.edition === "error") && <p role="alert" className="notice error">Không thực hiện được thao tác với bản báo cáo.</p>}
    <div className="workspace-section-head"><h2>Bản báo cáo đã lưu</h2></div>
    <EditionList editions={editions} />
    <div className="workspace-section-head"><h2>Dữ liệu phân tích nguồn</h2></div>
    {data ? <ReportList reports={data.reports} /> : <p className="notice error" role="alert">Không thể tải báo cáo. Vui lòng thử lại.</p>}
  </>;
}
