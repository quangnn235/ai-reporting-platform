import { ReportList } from "@/components/report-list";
import { loadReports } from "@/modules/reports/data";

export const metadata = { title: "Phân tích" };

export default async function Analysis() {
  const data = await loadReports();
  return <>
    <header className="workspace-head"><div><h1>Không gian phân tích</h1><p>Chọn báo cáo để xem thống kê và biểu đồ.</p></div></header>
    {data ? <ReportList reports={data.reports} /> : <p className="notice error" role="alert">Không thể tải báo cáo. Vui lòng thử lại.</p>}
  </>;
}
