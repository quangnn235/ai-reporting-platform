"use client";

import { useActionState, useState } from "react";
import { ArrowRight, FileUp } from "lucide-react";
import { authenticate } from "@/modules/auth/actions";
import { MAX_UPLOAD_BYTES } from "@/modules/processing/schema";
import { uploadReport } from "@/modules/reports/actions";
import { saveProfile } from "@/modules/users/actions";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const [message, submit, pending] = useActionState(authenticate.bind(null, mode), "");
  const register = mode === "register";
  return <form action={submit} className="form">
    <label>Email<input name="email" type="email" placeholder="ban@congty.vn" autoComplete="email" maxLength={254} required /></label>
    <label>Mật khẩu<input name="password" type="password" autoComplete={register ? "new-password" : "current-password"} minLength={register ? 8 : undefined} maxLength={72} required /></label>
    {register && <p className="muted">Mật khẩu có ít nhất 8 ký tự.</p>}
    {message && <p role="alert" className="notice error">{message}</p>}
    <button className="button" disabled={pending}>{pending ? "Đang xử lý…" : register ? "Tạo tài khoản" : "Đăng nhập"}<ArrowRight size={17} /></button>
  </form>;
}

export function UploadForm() {
  const [message, submit, pending] = useActionState(uploadReport, "");
  return <form action={submit} className="form">
    <label className="file-field">
      <span className="tile-icon"><FileUp size={24} /></span>
      <span>Chọn tệp CSV</span>
      <small>UTF-8, tối đa 2 MB</small>
      <input type="file" name="file" accept=".csv,text/csv" required onChange={({ currentTarget }) => {
        const file = currentTarget.files?.[0];
        currentTarget.setCustomValidity(file && file.size > MAX_UPLOAD_BYTES ? "Tệp tối đa 2 MB." : "");
      }} />
    </label>
    {message && <p role="alert" className="notice error">{message}</p>}
    <button className="button" disabled={pending}>{pending ? "Đang phân tích…" : "Phân tích và lưu báo cáo"}<ArrowRight size={17} /></button>
  </form>;
}

export function SettingsForm({ displayName }: { displayName: string }) {
  const [status, submit, pending] = useActionState(saveProfile, { message: "", ok: false });
  const [name, setName] = useState(displayName);
  return <form action={submit} className="form">
    <label>Tên hiển thị<input name="displayName" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required /></label>
    {status.message && <p role={status.ok ? "status" : "alert"} className={status.ok ? "notice" : "notice error"}>{status.message}</p>}
    <button className="button" disabled={pending}>{pending ? "Đang lưu…" : "Lưu hồ sơ"}</button>
  </form>;
}
