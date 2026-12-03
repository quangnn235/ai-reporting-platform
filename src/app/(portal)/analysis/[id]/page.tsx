import { createEdition } from "@/modules/report-editions/actions";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileSpreadsheet } from "lucide-react";
import { formatDate, loadReport } from "@/modules/reports/data";
import { summarize } from "@/modules/analysis/insights";
import { CompletenessChart } from "@/modules/visualization/completeness-chart";
import { DomainSummary } from "@/modules/analysis/domain-summary";
import { AiPanel } from "@/modules/ai/panel";
import { ExtendedStatistics } from "@/modules/analysis/statistics";
import { ProcessingSummary } from "@/modules/processing/summary";
import { PrintButton } from "@/modules/exports/print-button";

export const metadata = { title: "Chi tiết phân tích" };
const number = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 });
const percent = new Intl.NumberFormat("vi-VN", { style: "percent", maximumFractionDigits: 1 });

export default async function Report({ params }: { params: Promise<{ id: string }> }) {
  const result = await loadReport((await params).id);
  if (result.status === "missing") notFound();
  if (result.status === "error") return <p className="notice error" role="alert">Không thể tải báo cáo. Vui lòng thử lại.</p>;

  const { report } = result;
  const { profile } = report;
  const summary = summarize(profile);
  return <>
    <Link href="/analysis" className="back-link no-print"><ArrowLeft size={16} /> Không gian phân tích</Link>
    <header className="workspace-head"><div><h1>{report.source_name}</h1><p>Ngày tạo: {formatDate(report.created_at)}</p></div>
      <div className="report-actions no-print">
        <form action={createEdition.bind(null, report.id)}><button className="button">Tạo bản báo cáo</button></form>
        <a className="button button-secondary" href={"/reports/" + report.id + "/json"}>Tải JSON</a>
        <PrintButton />
        <a className="button" href={"/reports/" + report.id + "/excel"}><FileSpreadsheet size={17} /> Tải Excel</a>
      </div>
    </header>
    <div className="metrics">
      <div className="card metric"><p>Số dòng</p><strong>{number.format(profile.rows)}</strong></div>
      <div className="card metric"><p>Số cột</p><strong>{profile.columns.length}</strong></div>
      <div className="card metric"><p>Độ đầy đủ</p><strong>{percent.format(summary.completeness)}</strong></div>
    </div>
    <section className="card panel report-section">
      <h2>Chất lượng dữ liệu</h2>
      <p>Có {number.format(summary.missing)} ô thiếu dữ liệu và {summary.numeric.length} cột có thống kê số.
        {summary.missing > 0 && <> Cột thiếu nhiều nhất là <strong>{summary.mostMissing.name}</strong> ({number.format(summary.mostMissing.missing)} ô).</>}
      </p>
      <p className="muted">Các số liệu trên được tính từ dữ liệu sau xử lý.</p>
      <div className="no-print"><CompletenessChart profile={profile} /></div>
    </section>
    <section className="card panel report-section">
      <h2>Thống kê từng cột</h2>
      <div className="table-scroll"><table>
        <thead><tr><th>Cột</th><th>Ô thiếu</th><th>Giá trị duy nhất</th><th>Độ đầy đủ</th><th>Nhỏ nhất</th><th>Lớn nhất</th><th>Trung bình</th></tr></thead>
        <tbody>{profile.columns.map((column) => <tr key={column.name}>
          <th scope="row">{column.name}</th><td>{number.format(column.missing)}</td><td>{number.format(column.unique)}</td>
          <td>{percent.format((profile.rows - column.missing) / profile.rows)}</td>
          <td>{column.numeric ? number.format(column.numeric.min) : "—"}</td>
          <td>{column.numeric ? number.format(column.numeric.max) : "—"}</td>
          <td>{column.numeric ? number.format(column.numeric.mean) : "—"}</td>
        </tr>)}</tbody>
      </table></div>
    </section>
    <ProcessingSummary profile={profile} />
    <ExtendedStatistics profile={profile} />
    <DomainSummary profile={profile} />
    <AiPanel reportId={report.id} enoughData={profile.rows >= 20} />
  </>;
}
