"use client";

import { useActionState, useState } from "react";
import { updateEdition } from "./actions";
import { notes, sections, type EditionSettings } from "./schema";
import { templates } from "./templates";

const labels = {
  summary: "Tóm tắt điều hành", kpis: "Chỉ số và dữ liệu", charts: "Biểu đồ",
  insights: "Nhận xét", recommendations: "Khuyến nghị",
};

export function EditionEditor({ id, revision, settings }: { id: string; revision: number; settings: EditionSettings }) {
  const [message, action, pending] = useActionState(updateEdition.bind(null, id), "");
  return <form action={action} className="form">
    <div className="form" key={revision}>
      <input type="hidden" name="revision" value={revision} />
      <label>Tên báo cáo<input name="title" defaultValue={settings.title} maxLength={120} required /></label>
      <label>Lĩnh vực mẫu<select name="domain" defaultValue={settings.domain}>
        {Object.entries(templates).map(([value, { label }]) => <option key={value} value={value}>{label[0]}</option>)}
      </select></label>
      <div className="edition-fields">
        <label>Từ ngày<input type="date" name="periodStart" defaultValue={settings.periodStart} /></label>
        <label>Đến ngày<input type="date" name="periodEnd" defaultValue={settings.periodEnd} /></label>
      </div>
      <p className="muted">Khoảng ngày là nhãn báo cáo. Tải tệp đã lọc để thay đổi phạm vi tính số liệu.</p>
      <label>Mục tiêu<textarea name="goal" maxLength={400} defaultValue={settings.goal} /></label>
      <div className="edition-fields">
        <label>Đối tượng<select name="audience" defaultValue={settings.audience}>
          <option value="personal">Cá nhân</option><option value="staff">Nhân viên</option><option value="leader">Trưởng nhóm</option>
          <option value="manager">Quản lý</option><option value="owner">Chủ doanh nghiệp</option>
        </select></label>
        <label>Chi tiết<select name="detail" defaultValue={settings.detail}>
          <option value="summary">Tóm lược</option><option value="standard">Tiêu chuẩn</option><option value="detailed">Chi tiết</option>
        </select></label>
      </div>
      <label>Ngôn ngữ<select name="language" defaultValue={settings.language}>
        <option value="vi">Tiếng Việt</option><option value="en">English</option>
      </select></label>
      <fieldset className="edition-options">
        <legend>Mục hiển thị</legend>
        {sections.map((section) => <label key={section}>
          <input type="checkbox" name="visible" value={section} defaultChecked={settings.visible.includes(section)} />{labels[section]}
        </label>)}
      </fieldset>
      <p className="muted">Ghi chú xuất cùng báo cáo. Tạo lại một mục sẽ xóa ghi chú của mục đó và giữ các mục khác.</p>
      {notes.map((section) => <NoteField key={section} section={section} initial={settings.overrides[section] ?? ""} pending={pending} />)}
    </div>
    <div className="report-actions">
      <button className="button" name="intent" value="save" disabled={pending}>{pending ? "Đang lưu…" : "Lưu báo cáo"}</button>
      <button className="button button-secondary" name="intent" value="all" disabled={pending}>Tạo lại toàn bộ ghi chú</button>
    </div>
    {message && <p className="notice" role="status">{message}</p>}
  </form>;
}


function NoteField({ section, initial, pending }: { section: (typeof notes)[number]; initial: string; pending: boolean }) {
  const [value, setValue] = useState(initial);
  const label = labels[section].toLowerCase();
  return <div className="edition-note">
    <label>Ghi chú {label}<textarea name={section} maxLength={800} value={value}
      onChange={(event) => setValue(event.target.value)} /></label>
    <button className="button button-secondary button-small" name="intent" value={section} disabled={pending}>Tạo lại {label}</button>
  </div>;
}
