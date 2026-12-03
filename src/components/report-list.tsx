import Link from "next/link";
import { ArrowUpRight, FileText } from "lucide-react";
import { formatDate, type ReportMetadata } from "@/modules/reports/data";

export function ReportList({ reports }: { reports: ReportMetadata[] }) {
  if (!reports.length) return <div className="card empty"><FileText size={26} /><h3>Chưa có báo cáo</h3>
    <p>Tải tệp dữ liệu để tạo báo cáo đầu tiên.</p><Link className="button" href="/upload">Tải dữ liệu</Link>
  </div>;
  return <ul className="card report-list">{reports.map((report) => <li key={report.id}>
    <Link href={"/analysis/" + report.id}><span className="tile-icon"><FileText size={18} /></span>
      <span className="report-name">{report.source_name}<small>{formatDate(report.created_at)}</small></span>
      <ArrowUpRight size={18} />
    </Link>
  </li>)}</ul>;
}
