import Link from "next/link";
import { redirect } from "next/navigation";
import { ChartNoAxesColumnIncreasing } from "lucide-react";
import { Brand } from "./brand";
import { AuthForm } from "./forms";
import { supabaseConfig } from "@/modules/auth/config";
import { currentSession } from "@/modules/auth/server";

export async function AuthPage({ mode, notice }: { mode: "login" | "register"; notice?: string }) {
  if (await currentSession()) redirect("/dashboard");
  const register = mode === "register";
  const title = register ? "Tạo tài khoản" : "Đăng nhập";
  return <main className="auth-shell">
    <div className="auth-aside">
      <Brand />
      <div><span className="tile-icon"><ChartNoAxesColumnIncreasing size={25} /></span>
        <h2>Dữ liệu của bạn,<br />trong một nơi.</h2>
        <p>Tải CSV, xem chất lượng dữ liệu và lưu báo cáo để sử dụng lại.</p>
      </div>
      <Link href="/">← Về trang chủ</Link>
    </div>
    <section className="auth-main"><div className="auth-content">
      <h1>{title}</h1>
      <p className="muted">{register ? "Tạo không gian làm việc cá nhân." : "Truy cập không gian làm việc của bạn."}</p>
      {notice === "verify" && <p className="notice" role="status">Kiểm tra hộp thư để xác nhận đăng ký. Nếu email đã có tài khoản, hãy đăng nhập bằng mật khẩu hiện tại.</p>}
      {notice === "invalid" && <p className="notice error" role="alert">Liên kết xác nhận không hợp lệ hoặc đã hết hạn.</p>}
      {supabaseConfig() ? <AuthForm mode={mode} /> :
        <p className="notice" role="status">Đăng nhập và đăng ký sẽ dùng được sau khi quản trị viên cấu hình Supabase.</p>}
      <p className="auth-switch">{register ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
        <Link href={register ? "/login" : "/register"}>{register ? "Đăng nhập" : "Đăng ký"}</Link>
      </p>
    </div></section>
  </main>;
}
