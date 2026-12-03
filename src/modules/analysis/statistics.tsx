import type { DataProfile } from "@/modules/processing/schema";

const number = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 });
const types = {
  empty: "Trống", number: "Số", date: "Ngày", boolean: "Đúng/sai", category: "Phân loại", text: "Văn bản",
};
const roles = {
  unknown: "Chưa xác định", time: "Thời gian", identifier: "Mã định danh", sensitive: "Có thể nhạy cảm",
  revenue: "Doanh thu", cost: "Chi phí", quantity: "Số lượng", rate: "Tỷ lệ",
};
const direction = { up: "Tăng", down: "Giảm", flat: "Ổn định" };

const format = (value: number | null) => value === null ? "—" : number.format(value);

export function ExtendedStatistics({ profile }: { profile: DataProfile }) {
  const analysis = profile.analysis;
  if (!analysis) return <p className="notice">Báo cáo cũ có số liệu cơ bản. Tải lại tệp CSV để tạo thống kê mở rộng.</p>;
  const trends = analysis.details.flatMap((item, index) => item.trend
    ? [{ name: profile.columns[index].name, ...item.trend }] : []);

  return <>
    <section className="card panel report-section">
      <h2>Kiểu dữ liệu và chỉ số</h2>
      <p>Có {number.format(analysis.duplicateRows)} dòng trùng sau khi chuẩn hóa khoảng trắng. Ý nghĩa cột được suy đoán từ tiêu đề và định dạng.</p>
      <div className="table-scroll"><table>
        <thead><tr><th>Cột</th><th>Kiểu</th><th>Vai trò dự đoán</th><th>Trung vị</th><th>Tổng</th><th>Ngoại lệ IQR</th></tr></thead>
        <tbody>{analysis.details.map((item, index) => <tr key={profile.columns[index].name}>
          <th scope="row">{profile.columns[index].name}</th><td>{types[item.kind]}</td><td>{roles[item.role]}</td>
          <td>{format(item.median)}</td><td>{format(item.total)}</td><td>{format(item.outliers)}</td>
        </tr>)}</tbody>
      </table></div>
      <p className="muted">Ngoại lệ là điểm nằm ngoài 1,5 lần khoảng tứ phân vị. Chỉ tính với cột có ít nhất bốn giá trị số.</p>
    </section>
    <section className="card panel report-section">
      <h2>Xu hướng và so sánh kỳ</h2>
      {analysis.dateColumn !== null &&
        <p>Cột thời gian <strong>{profile.columns[analysis.dateColumn].name}</strong>. Kỳ có dữ liệu được gom theo UTC.</p>}
      {trends.length ? <>
        <div className="table-scroll"><table>
          <thead><tr><th>Chỉ số</th><th>Xu hướng</th><th>Kỳ trước</th><th>Kỳ gần nhất</th><th>Thay đổi</th></tr></thead>
          <tbody>{trends.map((item) => <tr key={item.name}>
            <th scope="row">{item.name}<small className="metric-detail">{item.aggregation === "sum" ? "Tổng" : "Trung bình"}</small></th>
            <td>{direction[item.direction]} ({item.periods} kỳ)</td>
            <td>{item.previous}<small className="metric-detail">{format(item.previousValue)}</small></td>
            <td>{item.current}<small className="metric-detail">{format(item.currentValue)}</small></td>
            <td>{item.percentChange === null ? "—" : format(item.percentChange) + "%"}</td>
          </tr>)}</tbody>
        </table></div>
        <p className="muted">Kỳ gần nhất có thể chưa đủ. Phần trăm thay đổi bỏ trống khi giá trị kỳ trước bằng 0.</p>
      </> : <p>Chưa đủ cặp thời gian và giá trị số để so sánh hai kỳ.</p>}
    </section>
  </>;
}
