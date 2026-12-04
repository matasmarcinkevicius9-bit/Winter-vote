import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/** Server-only Supabase client using the secret key. Never import from client components. */
export function db(): SupabaseClient {
  if (client) return client;
  // Forgive common copy-paste mistakes: spaces, quotes, trailing slash or /rest/v1.
  const url = (process.env.SUPABASE_URL ?? "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\/rest\/v1\/?$/, "")
    .replace(/\/+$/, "");
  const key = (process.env.SUPABASE_SECRET_KEY ?? "").trim().replace(/^["']|["']$/g, "");
  if (!url || !key) throw new Error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY");
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}


