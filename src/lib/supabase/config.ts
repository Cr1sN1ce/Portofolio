export function isPublicProjectKey(key: string) {
  if (/^sb_publishable_[\w-]+$/.test(key)) return true;
  const parts = key.split(".");
  if (parts.length !== 3) return false;
  try {
    const claims = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    return claims.role === "anon";
  } catch {
    return false;
  }
}

export function supabaseConfig() {
  if (process.env.PORTFOLIO_MODE === "demo") return null;
  const preview=process.env.VERCEL_ENV==="preview";
  const url=preview?process.env.PREVIEW_SUPABASE_URL:process.env.SUPABASE_URL;
  if (preview && (url !== "https://uggozkzubhavsoarpdik.supabase.co" || url === process.env.SUPABASE_URL)) return null;
  if (process.env.VERCEL_ENV === "production" && url !== "https://jkikuawzwmkkpbgmsjlx.supabase.co") return null;
  const key=preview?process.env.PREVIEW_SUPABASE_PUBLISHABLE_KEY:process.env.SUPABASE_PUBLISHABLE_KEY;
  return url && key && isPublicProjectKey(key) ? {url, key} : null;
}
