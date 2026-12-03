"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { serverClient } from "./server";

const credentials = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(72).refine((value) => Buffer.byteLength(value, "utf8") <= 72),
});

export async function authenticate(mode: "login" | "register", _: string, form: FormData) {
  const supabase = await serverClient();
  if (!supabase) return "Cần cấu hình Supabase trước khi sử dụng tài khoản.";

  const parsed = credentials.safeParse({
    email: String(form.get("email") ?? "").trim(),
    password: form.get("password"),
  });
  if (!parsed.success) return "Nhập email hợp lệ và mật khẩu tối đa 72 byte.";
  if (mode === "register" && parsed.data.password.length < 8) {
    return "Để đăng ký, hãy chọn mật khẩu có ít nhất 8 ký tự.";
  }

  if (mode === "register") {
    const { error, data } = await supabase.auth.signUp(parsed.data);
    // Confirm-email projects can return an obfuscated user for duplicate signup.
    if (error?.code === "user_already_exists" || error?.code === "email_exists") redirect("/login?notice=verify");
    if (error?.code === "weak_password") return "Mật khẩu chưa đáp ứng yêu cầu bảo mật của dự án.";
    if (error?.status === 429) return "Quá nhiều yêu cầu đăng ký. Vui lòng thử lại sau.";
    if (error) return "Không thể đăng ký lúc này. Vui lòng thử lại sau.";
    if (!data.session) redirect("/login?notice=verify");
  } else {
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error?.code === "invalid_credentials") return "Email hoặc mật khẩu không đúng.";
    if (error?.code === "email_not_confirmed") return "Hãy xác nhận địa chỉ email trước khi đăng nhập.";
    if (error?.status === 429) return "Quá nhiều lần đăng nhập. Vui lòng thử lại sau.";
    if (error) return "Không thể đăng nhập lúc này. Vui lòng thử lại sau.";
  }
  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await serverClient();
  const result = await supabase?.auth.signOut({ scope: "local" });
  if (result?.error) redirect("/settings?notice=signout");
  redirect("/login");
}
