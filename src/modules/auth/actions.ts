"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { serverClient } from "./server";

const credentials = z.object({
  email: z.email().max(254),
  password: z.string().min(8).max(72).refine((value) => Buffer.byteLength(value, "utf8") <= 72),
});

export async function authenticate(mode: "login" | "register", _: string, form: FormData) {
  const supabase = await serverClient();
  if (!supabase) return "Cần cấu hình Supabase trước khi sử dụng tài khoản.";

  const parsed = credentials.safeParse({
    email: String(form.get("email") ?? "").trim(),
    password: form.get("password"),
  });
  if (!parsed.success) return "Nhập email hợp lệ và mật khẩu từ 8 đến 72 byte.";

  if (mode === "register") {
    const { error, data } = await supabase.auth.signUp(parsed.data);
    if (error) return "Không thể đăng ký. Hãy kiểm tra thông tin hoặc thử lại sau.";
    if (!data.session) redirect("/login?notice=verify");
  } else {
    const { error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error) return "Không thể đăng nhập. Hãy kiểm tra mật khẩu và xác nhận email.";
  }
  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await serverClient();
  const result = await supabase?.auth.signOut({ scope: "local" });
  if (result?.error) redirect("/settings?notice=signout");
  redirect("/login");
}
