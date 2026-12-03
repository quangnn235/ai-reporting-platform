import { UploadForm } from "@/components/forms";

export const metadata = { title: "Tải dữ liệu" };

export default function Upload() {
  return <>
    <header className="workspace-head"><div><h1>Tải dữ liệu</h1><p>Chuẩn hóa dữ liệu và chọn cách làm sạch trước khi tạo báo cáo.</p></div></header>
    <div className="upload-grid">
      <section className="card panel"><h2>Tệp dữ liệu</h2><UploadForm /></section>
      <section className="card panel"><h2>Định dạng hỗ trợ</h2>
        <ul className="requirements"><li>Tệp CSV UTF-8, dùng dấu phẩy để phân cách.</li><li>XLSX dùng trang tính đầu, hàng đầu là tiêu đề. Chuyển công thức thành giá trị trước khi tải.</li><li>JSON UTF-8 gồm mảng đối tượng phẳng. CSV và XLSX cần tiêu đề duy nhất.</li><li>Tối đa 25.000 dòng, 30 cột và 2 MB.</li></ul>
        <p className="muted">Báo cáo lưu tên tệp và kết quả tổng hợp. Tệp gốc được xử lý trong bộ nhớ.</p>
        <a className="text-link" href="/examples/doanh-so.csv" download>Tải CSV mẫu</a>
      </section>
    </div>
  </>;
}
