import { EditionList } from "@/modules/report-editions/list";
import { loadEditions } from "@/modules/report-editions/data";
import Link from "next/link";
import { CalendarDays, FileText, Upload } from "lucide-react";
import { ReportList } from "@/components/report-list";
import { loadReports } from "@/modules/reports/data";
import { MONTHLY_REPORT_LIMIT } from "@/modules/usage/limits";
import { loadProfile } from "@/modules/users/profile";

export const metadata = { title: "Tổng quan" };

export default async function Dashboard() {
  const [data, profile, editions] = await Promise.all([loadReports(), loadProfile(), loadEditions(5)]);
  return <>
    <header className="workspace-head"><div><h1>Tổng quan</h1><p>{profile.displayName ? "Xin chào, " + profile.displayName + "." : "Theo dõi báo cáo và hạn mức sử dụng."}</p></div>
      <Link className="button" href="/upload"><Upload size={17} /> Tải dữ liệu</Link>
    </header>
    <div className="workspace-section-head"><h2>Bản báo cáo gần đây</h2><Link href="/reports">Xem lịch sử</Link></div>
    <EditionList editions={editions} />
    {data ? <>
      <div className="metrics">
        <div className="card metric"><span className="tile-icon"><CalendarDays size={19} /></span><p>Báo cáo tháng này (UTC)</p><strong>{data.used}</strong></div>
        <div className="card metric"><span className="tile-icon"><FileText size={19} /></span><p>Lượt phân tích còn lại</p><strong>{Math.max(0, MONTHLY_REPORT_LIMIT - data.used)}</strong></div>
      </div>
      <div className="workspace-section-head"><h2>Báo cáo gần đây</h2><Link href="/reports">Xem lịch sử</Link></div>
      <ReportList reports={data.reports.slice(0, 5)} />
    </> : <p role="alert" className="notice error">Không thể tải báo cáo. Kiểm tra kết nối hoặc thử lại sau.</p>}
  </>;
}
