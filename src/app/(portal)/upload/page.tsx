import { UploadForm } from "@/components/forms";

export const metadata = { title: "Tải dữ liệu" };

export default function Upload() {
  return <>
    <header className="workspace-head"><div><h1>Tải dữ liệu</h1><p>Kiểm tra cấu trúc CSV và tạo báo cáo thống kê.</p></div></header>
    <div className="upload-grid">
      <section className="card panel"><h2>Tệp dữ liệu</h2><UploadForm /></section>
      <section className="card panel"><h2>Định dạng hỗ trợ</h2>
        <ul className="requirements"><li>Tệp CSV UTF-8, dùng dấu phẩy để phân cách.</li><li>Hàng đầu tiên chứa tên cột duy nhất.</li><li>Tối đa 25.000 dòng, 30 cột và 2 MB.</li></ul>
        <p className="muted">Hệ thống chỉ lưu tên tệp và số liệu tổng hợp của từng cột.</p>
        <a className="text-link" href="/examples/doanh-so.csv" download>Tải CSV mẫu</a>
      </section>
    </div>
  </>;
}
