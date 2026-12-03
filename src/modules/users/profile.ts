import { requireSession } from "@/modules/auth/server";

export async function loadProfile() {
  const { supabase, user } = await requireSession();
  const result = await supabase.from("profiles").select("display_name").eq("user_id", user.id).maybeSingle();
  return {
    email: user.email ?? "",
    emailVerified: Boolean(user.email_confirmed_at),
    displayName: result.data?.display_name ?? "",
    unavailable: Boolean(result.error || !result.data),
  };
}
