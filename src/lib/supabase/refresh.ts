import { entryMarker } from "../owner-entry";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfig } from "./config";

export async function refreshAdmin(request: NextRequest, pathname: string, entry=false) {
  const url=request.nextUrl.clone();
  url.pathname=pathname;
  const rewrite=()=>{
    const headers=new Headers(request.headers);
    headers.delete('x-owner-entry');
    if(entry) headers.set('x-owner-entry',entryMarker(process.env.OWNER_ENTRY_PATH!));
    return NextResponse.rewrite(url,{request:{headers}});
  };
  let response = rewrite();
  const config = supabaseConfig();
  if (config) {
    const client = createServerClient(config.url, config.key, {
      cookieOptions: {httpOnly:true, secure:process.env.NODE_ENV === "production", sameSite:"lax", path:"/"},
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (values, headers) => {
          values.forEach(({name,value}) => request.cookies.set(name,value));
          response = rewrite();
          values.forEach(({name,value,options}) => response.cookies.set(name,value,options));
          new Headers(headers).forEach((value,key) => response.headers.set(key,value));
        },
      },
    });
    await client.auth.getClaims();
  }
  response.headers.set("Cache-Control","private, no-store");
  response.headers.set("X-Robots-Tag","noindex, nofollow");
  response.headers.set("Referrer-Policy","no-referrer");
  return response;
}
