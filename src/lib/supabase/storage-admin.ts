import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "./config";

export function storageAdmin() {
  const config = supabaseConfig();
  const key=process.env.VERCEL_ENV==='preview'?process.env.PREVIEW_STORAGE_SERVER_KEY:process.env.SUPABASE_STORAGE_SERVER_KEY;
  if (!config || !key) throw new Error("Supabase storage metadata configuration is incomplete");
  return createClient(config.url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}
