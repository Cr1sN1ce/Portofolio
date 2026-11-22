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
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  return url && key && isPublicProjectKey(key) ? {url, key} : null;
}
