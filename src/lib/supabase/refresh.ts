import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfig } from "./config";

export async function refreshAdmin(request: NextRequest) {
  let response = NextResponse.next({request});
  const config = supabaseConfig();
  if (config) {
    const client = createServerClient(config.url, config.key, {
      cookieOptions: {httpOnly:true, secure:process.env.NODE_ENV === "production", sameSite:"lax", path:"/"},
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (values, headers) => {
          values.forEach(({name,value}) => request.cookies.set(name,value));
          response = NextResponse.next({request});
          values.forEach(({name,value,options}) => response.cookies.set(name,value,options));
          new Headers(headers).forEach((value,key) => response.headers.set(key,value));
        },
      },
    });
    await client.auth.getClaims();
  }
  response.headers.set("Cache-Control","private, no-store");
  response.headers.set("X-Robots-Tag","noindex, nofollow");
  return response;
}
