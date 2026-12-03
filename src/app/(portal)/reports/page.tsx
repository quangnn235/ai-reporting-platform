import { ReportList } from "@/components/report-list";
import { loadReports } from "@/modules/reports/data";

export const metadata = { title: "Lịch sử báo cáo" };

export default async function Reports() {
  const data = await loadReports();
  return <>
    <header className="workspace-head"><div><h1>Lịch sử báo cáo</h1><p>Tối đa 100 báo cáo gần nhất, sắp xếp từ mới nhất.</p></div></header>
    {data ? <ReportList reports={data.reports} /> : <p className="notice error" role="alert">Không thể tải báo cáo. Vui lòng thử lại.</p>}
  </>;
}
