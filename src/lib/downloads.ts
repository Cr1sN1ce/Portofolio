import { safeUrl } from "./urls";

export function externalDownload(value: string | null | undefined) {
  const href = safeUrl(value);
  if (!href || !href.startsWith("https://")) return;
  const url = new URL(href);
  if (url.hostname === "github.com" && !/^\/[^/]+\/[^/]+\/releases\/download\/[^/]+\/[^/]+$/.test(url.pathname)) return;
  return href;
}

export const downloadHeaders = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer" };

export function downloadResponse(status: number, location?: string) {
  return new Response(null, {status, headers: {...downloadHeaders, ...(location && {Location:location})}});
}
