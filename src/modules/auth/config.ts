export function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  try {
    const endpoint = new URL(url);
    return ["http:", "https:"].includes(endpoint.protocol) ? { url, key } : null;
  } catch {
    return null;
  }
}
