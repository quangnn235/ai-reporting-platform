"use client";

import { useActionState, useState } from "react";
import { cleaningNames, domainNames } from "@/modules/processing/labels";
import { createSource, previewSource, syncSource, updateSource } from "./actions";
import type { loadSource } from "./data";
import { sourceTypes, type SourceType } from "./schema";

type Source = NonNullable<Awaited<ReturnType<typeof loadSource>>>;

function ConfigFields({ type, source }: { type: SourceType; source?: Source }) {
  const config = source?.configuration;
  const rest = config?.rest;
  return <>
    {type === "rest" && <>
      <label>Địa chỉ HTTPS<input type="url" name="endpoint" defaultValue={rest?.endpoint} required maxLength={400} /></label>
      <p className="muted">Chỉ dùng host đã được quản trị viên cho phép. Đặt tham số và khóa trong biểu mẫu xem trước.</p>
      <label>Phương thức<select name="method" defaultValue={rest?.method ?? "GET"}><option>GET</option><option>POST</option></select></label>
      <label>Kiểu xác thực<select name="authentication" defaultValue={source?.authentication ?? "none"}>
        <option value="none">Không xác thực</option><option value="api_key">API Key (X-API-Key)</option>
        <option value="bearer">Bearer Token</option><option value="basic">Basic</option>
      </select></label>
      <label>Đường dẫn mảng bản ghi trong JSON<input name="recordsPath" defaultValue={rest?.recordsPath} placeholder="Ví dụ: data.items" /></label>
      <label>Tên tham số phân trang<input name="pageParameter" defaultValue={rest?.pageParameter} placeholder="Ví dụ: page" /></label>
      <label>Số trang (tối đa 3)<input type="number" name="pages" min={1} max={3} defaultValue={rest?.pages ?? 1} /></label>
    </>}
    {type === "xlsx" && <>
      <label>Tên trang tính (tùy chọn)<input name="sheet" maxLength={31} defaultValue={config?.sheet} placeholder="Để trống dùng trang đầu tiên" /></label>
      <label>Vùng dữ liệu (tùy chọn)<input name="range" defaultValue={config?.range} placeholder="Ví dụ: B2:E100" /></label>
    </>}
    {type !== "rest" && <label>Cột định danh để ghép hai tệp (tùy chọn)
      <input name="recordKey" defaultValue={config?.recordKey} maxLength={100} />
    </label>}
    <label>Lĩnh vực phân tích<select name="domain" defaultValue={config?.processing.domain ?? "general"}>
      <option value="auto">Tự nhận diện ở bước phân tích</option>
      {Object.entries(domainNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select></label>
    <label>Làm sạch<select name="cleaning" defaultValue={config?.processing.cleaning ?? "keep"}>
      {Object.entries(cleaningNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select></label>
  </>;
}

export function CreateSourceForm({ restEnabled }: { restEnabled: boolean }) {
  const [type, setType] = useState<SourceType>("csv");
  const [error, action, pending] = useActionState(createSource, "");
  return <form action={action} className="form">
    <label>Tên nguồn<input name="name" required maxLength={100} /></label>
    <label>Định dạng nguồn<select name="type" value={type} onChange={(event) => setType(event.target.value as SourceType)}>
      {sourceTypes.map((item) => <option key={item} value={item} disabled={item === "rest" && !restEnabled}>{item.toUpperCase()}</option>)}
    </select></label>
    <ConfigFields key={type} type={type} />
    {error && <p role="alert" className="notice error">{error}</p>}
    <button className="button" disabled={pending}>Thêm nguồn</button>
  </form>;
}

const dataTypes = { empty: "Trống", date: "Ngày ISO/DD/MM/YYYY", boolean: "Boolean", number: "Số", mixed: "Số lẫn văn bản", text: "Văn bản" };

export function SourceWorkspace({ source }: { source: Source }) {
  const [preview, previewAction, loading] = useActionState(previewSource.bind(null, source.id), null);
  const [synced, syncAction, syncing] = useActionState(syncSource.bind(null, source.id), "");
  const [saved, saveAction, saving] = useActionState(updateSource.bind(null, source.id), "");
  const discovery = preview && "data" in preview ? preview.data : null;
  const rawFields = discovery?.sourceFields ?? source.configuration.mapping.map((item) => item.source);
  const rules = source.configuration.mapping;
  return <div className="edition-layout">
    <section className="card panel">
      <h2>Kiểm tra kết nối và xem trước</h2>
      {source.status === "disconnected" ? <p className="notice">Nguồn đã ngắt kết nối.</p> :
      <form action={previewAction} className="form">
        {source.source_type === "rest" ? <>
          <p>{source.configuration.rest?.endpoint} · {source.configuration.rest?.method}</p>
          {source.authentication !== "none" && <label>{source.authentication === "basic" ? "Tên đăng nhập:mật khẩu" : "Khóa hoặc token"}
            <input type="password" name="credential" autoComplete="off" maxLength={1000} required />
          </label>}
          <label>Tham số URL (JSON)<textarea name="query" placeholder={'{"limit":"100"}'} /></label>
          <label>Header bổ sung (JSON, tiền tố x-client-)<textarea name="headers" /></label>
          {source.configuration.rest?.method === "POST" && <label>Nội dung yêu cầu (JSON)<textarea name="body" /></label>}
          <p className="muted">Khóa, header, tham số và nội dung yêu cầu chỉ dùng cho lần xem trước này.</p>
        </> : <label>Tệp {source.source_type.toUpperCase()} (tối đa 2 MiB)
          <input type="file" name="file" accept={"." + source.source_type} required />
        </label>}
        {source.configuration.recordKey && <label>Tệp thứ hai cùng schema (tùy chọn)
          <input type="file" name="file2" accept={"." + source.source_type} />
        </label>}
        <button className="button" disabled={loading || syncing}>{loading ? "Đang đọc…" : "Kiểm tra và xem trước"}</button>
      </form>}
      {preview && "error" in preview && <p role="alert" className="notice error">{preview.error}</p>}
      {preview && "data" in preview && <>
        <p>{preview.data.rowCount} dòng · {preview.data.fields.length} cột sau ánh xạ · {preview.data.duplicates} dòng trùng</p>
        {preview.data.inconsistent && <p className="notice">Các bản ghi JSON thiếu khóa khác nhau. Các giá trị còn thiếu được giữ dưới dạng null.</p>}
        <div className="table-scroll"><table>
          <thead><tr><th>Cột</th><th>Kiểu</th><th>Ô thiếu</th><th>ID khả dĩ</th></tr></thead>
          <tbody>{preview.data.fields.map((field) => <tr key={field.name}><th scope="row">{field.name}</th>
            <td>{dataTypes[field.type]}</td><td>{field.missing}</td><td>{field.possibleId ? "Có" : "—"}</td>
          </tr>)}</tbody>
        </table></div>
        <p className="muted">Mẫu tối đa 8 dòng và 12 cột. Dữ liệu xem trước có hiệu lực 2 phút.</p>
        <div className="table-scroll"><table>
          <thead><tr>{preview.data.fields.slice(0, 12).map((field) => <th key={field.name}>{field.name}</th>)}</tr></thead>
          <tbody>{preview.data.rows.map((row, index) => <tr key={index}>{row.map((value, column) => <td key={column}>{value ?? "—"}</td>)}</tr>)}</tbody>
        </table></div>
        {source.status === "ready" && <form action={syncAction} className="form">
          <input type="hidden" name="preview" value={preview.token} />
          <button className="button" disabled={syncing || loading}>{syncing ? "Đang đồng bộ…" : "Xác nhận nhập và đồng bộ"}</button>
        </form>}
      </>}
      {synced && <p role="status" className="notice">{synced}</p>}
    </section>
    <section className="card panel">
      <h2>Cấu hình và ánh xạ</h2>
      <form action={saveAction} className="form">
        <label>Tên nguồn<input name="name" defaultValue={source.name} required maxLength={100} /></label>
        <ConfigFields type={source.source_type} source={source} />
        <h3>Ánh xạ trường</h3>
        {rawFields.length === 0 && <p className="muted">Xem trước dữ liệu để chọn cột và kiểu đích.</p>}
        {rawFields.map((field) => {
          const rule = rules.find((item) => item.source === field);
          return <fieldset className="edition-options" key={field}>
            <legend>{field}</legend><input type="hidden" name="source" value={field} />
            <label>Tên đích<input name="target" maxLength={100} defaultValue={rule?.target ?? field} /></label>
            <label>Chuyển đổi<select name="conversion" defaultValue={rule?.type ?? "keep"}>
              <option value="keep">Giữ nguyên</option><option value="text">Văn bản</option><option value="number">Số</option>
              <option value="date">Ngày</option><option value="boolean">Boolean</option><option value="omit">Bỏ cột</option>
            </select></label>
          </fieldset>;
        })}
        <button className="button button-secondary" disabled={saving || syncing || loading}>Lưu cấu hình</button>
        {saved && <p role="status" className="notice">{saved}</p>}
      </form>
    </section>
  </div>;
}
