import { NextResponse, type NextRequest } from "next/server";
import { serverClient } from "@/modules/auth/server";

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const supabase = await serverClient();
  if (tokenHash && supabase) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "email" });
    if (!error) return NextResponse.redirect(new URL("/dashboard", request.url));
  }
  return NextResponse.redirect(new URL("/login?notice=invalid", request.url));
}
