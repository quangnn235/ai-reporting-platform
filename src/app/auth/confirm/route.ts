import { NextResponse, type NextRequest } from "next/server";
import { serverClient } from "@/modules/auth/server";

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const supabase = tokenHash && tokenHash.length <= 512 ? await serverClient() : null;
  let target = "/login?notice=invalid";

  if (supabase && tokenHash) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "email" });
    if (!error) target = "/dashboard";
  }

  // Keep the browser on the origin that received the session cookie.
  return new NextResponse(null, {
    status: 307,
    headers: { Location: target, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}
