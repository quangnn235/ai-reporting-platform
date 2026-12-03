export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
} as const;

function isPublicKey(key: string) {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;
  const jwt = key.split(".");
  if (jwt.length !== 3) return false;
  try {
    return JSON.parse(Buffer.from(jwt[1], "base64url").toString("utf8"))?.role === "anon";
  } catch {
    return false;
  }
}

export function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key || !isPublicKey(key)) return null;
  try {
    const endpoint = new URL(url);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(endpoint.hostname);
    if (endpoint.username || endpoint.password || endpoint.search || endpoint.hash) return null;
    return endpoint.protocol === "https:" || (local && endpoint.protocol === "http:") ? { url, key } : null;
  } catch {
    return null;
  }
}
