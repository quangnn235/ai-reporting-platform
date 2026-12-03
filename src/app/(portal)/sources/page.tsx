import Link from "next/link";
import { formatDate } from "@/modules/reports/data";
import { loadSources } from "@/modules/integration/data";
import { CreateSourceForm } from "@/modules/integration/forms";

export const metadata = { title: "Nguồn dữ liệu" };

export default async function Page() {
  const sources = await loadSources();
  const restEnabled = Boolean(process.env.DATA_CONNECTOR_HOSTS?.trim());
  return <>
    <header className="workspace-head"><div><h1>Nguồn dữ liệu</h1><p>Quản lý kết nối, ánh xạ và lịch sử nhập dữ liệu.</p></div></header>
    <div className="edition-layout">
      <section className="card panel"><h2>Nguồn đã lưu</h2>
        {sources === null ? <p className="notice error">Chưa đọc được dữ liệu nguồn.</p> : !sources.length
          ? <p>Chưa có nguồn dữ liệu.</p> : <ul className="report-list">{sources.map((source) => <li key={source.id}>
            <Link href={"/sources/" + source.id}><span className="report-name">{source.name}
              <small>{source.source_type.toUpperCase()} · {source.status === "ready" ? "Sẵn sàng" : "Đã ngắt"} · {source.row_count ?? "—"} dòng · {source.last_sync ? formatDate(source.last_sync) : "Chưa đồng bộ"}</small>
            </span></Link>
          </li>)}</ul>}
      </section>
      <section className="card panel"><h2>Thêm nguồn</h2>
        {!restEnabled && <p className="muted">REST cần danh sách host HTTPS do quản trị viên cấu hình.</p>}
        <p className="muted">Google Sheets và database ngoài chưa khả dụng. Có thể nhập qua tệp xuất CSV hoặc XLSX.</p>
        <CreateSourceForm restEnabled={restEnabled} />
      </section>
    </div>
  </>;
}
