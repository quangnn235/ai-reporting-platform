"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireSession } from "@/modules/auth/server";

export async function saveProfile(_: { message: string; ok: boolean }, form: FormData) {
  const { supabase, user } = await requireSession();
  const name = z.string().trim().min(1).max(80).safeParse(form.get("displayName"));
  if (!name.success) return { message: "Tên hiển thị phải có từ 1 đến 80 ký tự.", ok: false };

  const { data, error } = await supabase.from("profiles")
    .update({ display_name: name.data }).eq("user_id", user.id).select("user_id").maybeSingle();
  if (error || !data) return { message: "Không thể lưu hồ sơ. Vui lòng thử lại.", ok: false };
  revalidatePath("/settings");
  return { message: "Đã lưu hồ sơ.", ok: true };
}
