import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { refreshAdmin } from "./lib/supabase/refresh";
import { ownerEntry } from "./lib/owner-entry";

const localize = createMiddleware(routing);
const missing = () => new NextResponse(null, {status:404, headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex"}});

export default function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const entry = ownerEntry();
  if (/^\/(?:admin)(?:\/|$)/i.test(path)) return missing();
  if (entry && path === entry) return refreshAdmin(request,"/admin/login",true);
  if (/^\/studio(?:\/|$)/.test(path)) {
    if (!entry || !/^\/studio(?:\/(?:mfa|cv|media|pages|projects|releases|settings|security|activity|storage|localization|analytics|github|telegram|updates|notifications|links)(?:\/[a-z0-9-]+)*)?$/.test(path)) return missing();
    return refreshAdmin(request,path.replace(/^\/studio/,"/admin"));
  }
  return localize(request);
}

export const config = {
  matcher: ["/admin/:path*", "/studio/:path*", "/((?!api/|downloads/|_next/|_vercel/|.*\\..*).*)"],
};
