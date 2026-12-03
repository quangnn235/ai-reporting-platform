import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDate } from "@/modules/reports/data";
import { PrintButton } from "@/modules/exports/print-button";
import { deleteEdition } from "@/modules/report-editions/actions";
import { EditionChart } from "@/modules/report-editions/charts";
import { loadEdition } from "@/modules/report-editions/data";
import { EditionEditor } from "@/modules/report-editions/editor";
import { sections, type EditionSettings } from "@/modules/report-editions/schema";
import { audienceNames, editionTables, narrativeLines } from "@/modules/report-editions/tables";

export const metadata = { title: "Bản báo cáo" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const result = await loadEdition((await params).id);
  if (result.status === "missing") notFound();
  if (result.status === "error") return <p className="notice error" role="alert">Không mở được bản báo cáo.</p>;
  const { edition, report, source } = result;
  const { settings } = edition;
  const { local } = report;
  const format = new Intl.NumberFormat(settings.language === "vi" ? "vi-VN" : "en", { maximumFractionDigits: 3 });
  const exported = editionTables(report, settings);
  const prefix = "/reports/editions/" + edition.id + "/export/";
  const display = (value: string | number | null) => typeof value === "number" ? format.format(value) : value ?? "—";
  const displayDate = settings.language === "vi" ? formatDate(edition.updated_at) :
    new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(edition.updated_at));

  return <>
    <Link href="/reports" className="back-link no-print">← Lịch sử báo cáo</Link>
    <div className="edition-layout">
      <article className="edition-document" lang={settings.language}>
        <header className="workspace-head">
          <div>
            <p>{report.domain} · {displayDate}</p>
            <h1>{settings.title}</h1>
            <p>{local("Kỳ báo cáo", "Reporting period")} {report.period}</p>
            <p>{local("Nguồn", "Source")} {source.source_name} · {audienceNames[settings.audience][settings.language === "vi" ? 0 : 1]}</p>
            {settings.goal && <p>{local("Mục tiêu", "Goal")} {settings.goal}</p>}
            {report.periodNote && <p className="muted">{report.periodNote}</p>}
            {report.domainNote && <p className="notice">{report.domainNote}</p>}
          </div>
          <div className="report-actions no-print">
            <PrintButton />
            <a className="button button-secondary" href={prefix + "xlsx"}>Excel</a>
            <a className="button button-secondary" href={prefix + "csv"}>CSV</a>
          </div>
        </header>
        {sections.filter((section) => settings.visible.includes(section)).map((section) => {
          const lines = narrativeLines(report, section);
          const note = settings.overrides[section as keyof EditionSettings["overrides"]];
          const tables = exported.filter((table) => table.section === section);
          return <section key={section} className="card panel report-section">
            <h2>{report.labels[section]}</h2>
            {lines.length > 0 && <ul className="requirements">{lines.map((line, index) => <li key={index}>{line}</li>)}</ul>}
            {section === "insights" && <p className="muted">{report.qualitative.length
              ? "Gemini diễn giải các tín hiệu ở bảng tổng quan và thống kê nguồn. Nội dung cần được đối chiếu."
              : local("Nhận xét từ thống kê nội bộ. Có thể dùng Gemini Free ở báo cáo nguồn khi đủ điều kiện.", "Insights use internal statistics. Gemini Free is available from the source report when eligible.")}</p>}
            {section === "charts" && <div className="edition-chart-grid">
              {report.charts.map((chart, index) => <EditionChart key={index} chart={chart} />)}
            </div>}
            {section !== "charts" && tables.map((table, index) => <div key={index} className="table-scroll">
              {section === "kpis" && index > 0 && <h3>{table.name}</h3>}
              <table>
                <thead><tr>{table.rows[0].map((value, column) => <th key={column} scope="col">{value}</th>)}</tr></thead>
                <tbody>{table.rows.slice(1).map((row, rowIndex) => <tr key={rowIndex}>
                  {row.map((value, column) => column === 0
                    ? <th key={column} scope="row">{display(value)}</th>
                    : <td key={column}>{display(value)}</td>)}
                </tr>)}</tbody>
              </table>
            </div>)}
            {section === "recommendations" && <p className="muted">{report.recommendations.length
              ? local("Nguyên nhân chưa được xác minh. Hành động đề xuất là bước kiểm tra dữ liệu.", "Causes remain unverified. Suggested actions are validation steps.")
              : local("Chưa có vấn đề đã xác định cần đề xuất hành động.", "No observed issue warrants a recommendation.")}</p>}
            {note && <p className="edition-annotation"><strong>{local("Ghi chú của người dùng", "User note")}</strong> {note}</p>}
          </section>;
        })}
      </article>
      <aside className="card panel no-print">
        <h2>Chỉnh sửa báo cáo</h2>
        <p><Link className="text-link" href={"/analysis/" + source.id}>Mở dữ liệu nguồn và bảng điều khiển Gemini</Link></p>
        <EditionEditor id={edition.id} revision={edition.revision} settings={settings} />
        <form action={deleteEdition.bind(null, edition.id)} className="edition-options">
          <label><input type="checkbox" name="confirm" required /> Xác nhận xóa bản báo cáo này</label>
          <button className="button button-secondary">Xóa bản báo cáo</button>
        </form>
      </aside>
    </div>
  </>;
}
