import type { DataProfile } from "./schema";
import { cleaningNames, domainNames } from "./labels";

const numbers = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 });
const format = (n: number | null) => n === null ? "—" : numbers.format(n);
const warnings = {
  missing: "Tệp có ô trống.",
  duplicates: "Tệp có dòng trùng.",
  invalid_types: "Một số giá trị không khớp kiểu dữ liệu dự kiến.",
  outliers: "Có giá trị vượt ngưỡng ngoại lệ IQR.",
  groups_limited: "Các nhóm ngoài 10 nhóm phổ biến nhất được gộp vào nhóm Khác.",
};

export function ProcessingSummary({ profile }: { profile: DataProfile }) {
  const result = profile.processing;
  if (!result) return null;
  const { metadata, quality, grouping } = result;
  return <section className="card panel report-section">
    <h2>Kết quả xử lý dữ liệu</h2>
    <p>{metadata.format.toUpperCase()} · {domainNames[metadata.domain]} · {cleaningNames[metadata.cleaning]}</p>
    <p>{format(quality.inputRows)} dòng đầu vào · {format(profile.rows)} dòng sau xử lý · {format(quality.missingCells)} ô thiếu ban đầu · {format(quality.duplicateRows)} dòng trùng ban đầu</p>
    <p>Đã bỏ {format(quality.incompleteRemoved)} dòng thiếu và {format(quality.duplicatesRemoved)} dòng trùng.</p>
    {result.warnings.length > 0 && <ul className="requirements">{result.warnings.map((code) => <li key={code}>{warnings[code]}</li>)}</ul>}
    {quality.invalidTypes.length > 0 && <ul className="requirements">{quality.invalidTypes.map(({ column, count, expected }) =>
      <li key={column}>{column} có {format(count)} giá trị không phải {expected === "date" ? "ngày hợp lệ" : "số"}.</li>)}</ul>}
    <div className="table-scroll"><table>
      <thead><tr><th>Cột</th><th>Số giá trị</th><th>Tỷ lệ có dữ liệu</th><th>Tổng</th></tr></thead>
      <tbody>{result.aggregates.map((item) => <tr key={item.column}>
        <th scope="row">{item.column}</th><td>{format(item.count)}</td><td>{format(item.percentPresent)}%</td><td>{format(item.sum)}</td>
      </tr>)}</tbody>
    </table></div>
    {grouping && <>
      <h3 className="narrative-heading">Phân nhóm theo {grouping.column}</h3>
      {grouping.metric && <p>Chỉ số tổng hợp {grouping.metric}</p>}
      <div className="table-scroll"><table>
        <thead><tr><th>Nhóm</th><th>Số dòng</th><th>Tỷ lệ</th>
          {grouping.metric && <><th>Tổng</th><th>Trung bình</th><th>Nhỏ nhất</th><th>Lớn nhất</th></>}
        </tr></thead>
        <tbody>{grouping.groups.map((group, index) => <tr key={index}>
          <th scope="row">{group.kind === "missing" ? "Thiếu nhãn" : group.kind === "other" ? "Khác" : group.label}</th>
          <td>{format(group.count)}</td><td>{format(group.percent)}%</td>
          {grouping.metric && <><td>{format(group.numeric?.sum ?? null)}</td><td>{format(group.numeric?.mean ?? null)}</td>
            <td>{format(group.numeric?.min ?? null)}</td><td>{format(group.numeric?.max ?? null)}</td></>}
        </tr>)}</tbody>
      </table></div>
    </>}
  </section>;
}
