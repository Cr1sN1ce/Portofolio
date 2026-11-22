import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "./config";

export function publicClient(cache = true) {
  const config = supabaseConfig();
  if (!config) return null;
  return createClient(config.url, config.key, {
    auth: {persistSession:false, autoRefreshToken:false, detectSessionInUrl:false},
    global: {fetch: (input, init) => fetch(input, cache
      ? {...init, next:{revalidate:120, tags:["portfolio"]}}
      : {...init, cache:"no-store"})},
  });
}
