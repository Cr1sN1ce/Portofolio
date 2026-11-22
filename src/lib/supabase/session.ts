import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseConfig } from "./config";

export async function sessionClient(writable = false) {
  const config = supabaseConfig();
  if (!config) return null;
  const jar = await cookies();
  return createServerClient(config.url, config.key, {
    cookieOptions: {httpOnly:true, secure:process.env.NODE_ENV === "production", sameSite:"lax", path:"/"},
    cookies: {
      getAll: () => jar.getAll(),
      setAll: values => {
        if (!writable) return;
        values.forEach(({name,value,options}) => jar.set(name,value,options));
      },
    },
    global: {fetch: (input, init) => fetch(input,{...init, cache:"no-store"})},
  });
}
