import type { DataProfile } from "@/modules/processing/schema";
import { domainNames } from "@/modules/processing/labels";

const number = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 });
const unitLabels = {
  count: "", percent: "%", position: " vị trí", source_amount: " (đơn vị nguồn)", source_score: " (thang điểm nguồn)", ms: " ms",
};

export function DomainSummary({ profile }: { profile: DataProfile }) {
  const result = profile.processing?.domainAnalysis;
  if (!result) return null;
  return <section className="card panel report-section">
    <h2>Phân tích lĩnh vực {domainNames[result.domain]}</h2>
    <p>{result.selection === "automatic" ? "Nhận diện tự động từ tên cột và kiểu dữ liệu." : "Lĩnh vực do bạn chọn khi tải tệp."}</p>
    {result.metrics.length ? <div className="table-scroll"><table>
      <thead><tr><th>Chỉ số</th><th>Kết quả</th><th>Cách tính</th></tr></thead>
      <tbody>{result.metrics.map(metric => <tr key={metric.id}>
        <th scope="row">{metric.label}</th>
        <td>{metric.value !== null
          ? <>{number.format(metric.value)}{unitLabels[metric.unit]}
            {metric.warning && <small className="metric-detail">Vượt ngân sách đã nhập</small>}</>
          : <ul>{metric.groups.map((group, index) => <li key={index}>
            {group.label} · {number.format(group.value)}{unitLabels[metric.unit]}
          </li>)}</ul>}
        </td>
        <td className="domain-formula">{metric.formula}</td>
      </tr>)}</tbody>
    </table></div> : <p className="notice">Chưa đủ dữ liệu phù hợp để tính KPI trong lĩnh vực này.</p>}
    {result.unavailable.length > 0 && <details>
      <summary>KPI chưa đủ dữ liệu ({result.unavailable.length})</summary>
      <ul className="requirements">{result.unavailable.map(metric => <li key={metric.id}>{metric.label}</li>)}</ul>
    </details>}
  </section>;
}
