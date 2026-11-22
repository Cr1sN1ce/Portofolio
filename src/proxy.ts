import createMiddleware from "next-intl/middleware";
import type { NextRequest } from "next/server";
import { routing } from "./i18n/routing";
import { refreshAdmin } from "./lib/supabase/refresh";

const localize = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/admin" || request.nextUrl.pathname.startsWith("/admin/")) return refreshAdmin(request);
  return localize(request);
}

export const config = {
  matcher: ["/admin/:path*", "/((?!api|admin|downloads|_next|_vercel|.*\\..*).*)"],
};
