import Link from "next/link";
import { ArrowRight, ChartNoAxesColumnIncreasing, FileSpreadsheet, FileText, Upload, LayoutDashboard, PanelTop, Check } from "lucide-react";
import { Brand } from "@/components/brand";

const features = [
  { icon: Upload, title: "Tải tệp dữ liệu", detail: "Kiểm tra định dạng, tiêu đề và số dòng trước khi bắt đầu phân tích." },
  { icon: ChartNoAxesColumnIncreasing, title: "Hiểu dữ liệu", detail: "Xem tỷ lệ đầy đủ, giá trị thiếu và thống kê cho từng cột." },
  { icon: FileSpreadsheet, title: "Xuất báo cáo", detail: "Mở lại báo cáo đã lưu, tải bảng Excel hoặc lưu PDF từ trình duyệt." },
];

export default function Home() {
  return (
    <>
      <header className="site-header"><nav className="site-nav" aria-label="Điều hướng chính">
        <Brand />
        <div className="nav-links"><a href="#tinh-nang">Tính năng</a><Link href="/login">Đăng nhập</Link>
          <Link className="button button-small" href="/register">Tạo tài khoản <ArrowRight size={15} /></Link>
        </div>
      </nav></header>
      <main>
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow"><span className="status-dot" /> NỀN TẢNG PHÂN TÍCH DỮ LIỆU</span>
            <h1>Hiểu dữ liệu.<br /><span>Báo cáo rõ ràng.</span></h1>
            <p>Từ dữ liệu đến báo cáo có thể chia sẻ. Theo dõi chất lượng dữ liệu, so sánh các cột và xuất kết quả ngay trong một không gian làm việc.</p>
            <div className="hero-actions">
              <Link href="/register" className="button">Bắt đầu phân tích <ArrowRight size={18} /></Link>
              <a href="#tinh-nang" className="button button-secondary">Khám phá tính năng</a>
            </div>
            <div className="hero-meta"><Check size={15} /> Hỗ trợ CSV, XLSX và JSON <Check size={15} /> Xuất Excel và PDF</div>
          </div>
          <figure className="product-preview">
            <div className="preview-top"><PanelTop size={15} /> Không gian phân tích <span>Dữ liệu minh họa</span></div>
            <div className="preview-body">
              <div className="preview-side" aria-hidden="true"><LayoutDashboard size={17} /><ChartNoAxesColumnIncreasing size={17} /><FileText size={17} /></div>
              <div className="preview-main">
                <div className="preview-caption">BÁO CÁO DỮ LIỆU</div><b>Doanh số theo khu vực</b>
                <div className="preview-metrics"><div>Số dòng<strong>1.248</strong></div><div>Số cột<strong>8</strong></div><div>Độ đầy đủ<strong>96%</strong></div></div>
                <div className="preview-chart"><span>Dữ liệu đầy đủ theo cột</span>
                  <div className="preview-bars" aria-hidden="true">{[85, 54, 71, 60, 91, 78, 97, 72].map((height, index) => <i key={index} style={{ height: height + "%" }} />)}</div>
                </div>
              </div>
            </div>
          </figure>
        </section>
        <section id="tinh-nang" className="features">
          <div className="section-head"><div className="eyebrow">QUY TRÌNH LÀM VIỆC</div><h2>Từ dữ liệu đến báo cáo</h2></div>
          <div className="feature-grid">{features.map(({ icon: Icon, title, detail }) => <article className="card feature" key={title}><span className="tile-icon"><Icon size={23} /></span><h3>{title}</h3><p>{detail}</p></article>)}</div>
        </section>
      </main>
      <footer className="site-footer"><Brand /><span>AI Reporting Platform</span></footer>
    </>
  );
}
