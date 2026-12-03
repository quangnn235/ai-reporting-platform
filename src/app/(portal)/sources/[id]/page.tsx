import Link from "next/link";
import { notFound } from "next/navigation";
import { loadSource, loadSyncs } from "@/modules/integration/data";
import { manageSource } from "@/modules/integration/actions";
import { SourceWorkspace } from "@/modules/integration/forms";
import { formatDate } from "@/modules/reports/data";

export const metadata = { title: "Chi tiết nguồn" };
const errors: Record<string, string> = {
  invalid_data: "Dữ liệu hoặc cấu hình không hợp lệ", connection_failed: "Kết nối thất bại",
  rate_limited: "Đã chạm giới hạn", timeout: "Hết thời gian chờ", report_limit: "Hết hạn mức báo cáo",
  domain_required: "Cần chọn lĩnh vực",
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const source = await loadSource(id);
  if (!source) notFound();
  const syncs = await loadSyncs(id);
  return <>
    <Link className="back-link" href="/sources">← Nguồn dữ liệu</Link>
    <header className="workspace-head"><div><h1>{source.name}</h1>
      <p>{source.source_type.toUpperCase()} · {source.status === "ready" ? "Sẵn sàng" : "Đã ngắt"} · {source.row_count ?? "—"} dòng</p>
    </div></header>
    <SourceWorkspace source={source} />
    <section className="card panel report-section">
      <h2>Lịch sử đồng bộ</h2>
      {syncs === null ? <p role="alert">Không đọc được lịch sử.</p> : !syncs.length ? <p>Chưa có lần đồng bộ.</p> :
        <ul className="requirements">{syncs.map((sync) => <li key={sync.id}>{formatDate(sync.created_at)} · {
          sync.report_id ? <Link className="text-link" href={"/analysis/" + sync.report_id}>Mở kết quả phân tích</Link>
            : "Lỗi: " + (errors[sync.error_code ?? ""] ?? "Chưa xác định")
        }</li>)}</ul>}
      <p className="muted">Để thử lại sau lỗi, xem trước dữ liệu rồi xác nhận đồng bộ.</p>
    </section>
    <section className="card panel report-section">
      <h2>Quản lý nguồn</h2>
      <form className="form" action={manageSource.bind(null, id)}>
        <button className="button button-secondary" name="intent" value={source.status === "ready" ? "disconnect" : "reconnect"}>
          {source.status === "ready" ? "Ngắt kết nối" : "Kết nối lại"}
        </button>
        <label><input type="checkbox" name="confirm" /> Xác nhận xóa nguồn và lịch sử đồng bộ</label>
        <p className="muted">Báo cáo đã tạo vẫn còn trong lịch sử báo cáo.</p>
        <button className="button button-secondary" name="intent" value="delete">Xóa nguồn</button>
      </form>
    </section>
  </>;
}
