import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { sessionCookieOptions, supabaseConfig } from "./config";

export const serverClient = cache(async () => {
  const store = await cookies();
  const config = supabaseConfig();
  if (!config) return null;
  return createServerClient(config.url, config.key, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll: () => store.getAll(),
      setAll(updates) {
        try {
          updates.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server Components cannot write cookies. The proxy handles token refresh.
        }
      },
    },
  });
});

export const currentSession = cache(async () => {
  const supabase = await serverClient();
  if (!supabase) return null;
  const { data: { user }, error } = await supabase.auth.getUser();
  return user && !error ? { supabase, user } : null;
});

export async function requireSession() {
  const session = await currentSession();
  if (!session) redirect("/login");
  return session;
}
