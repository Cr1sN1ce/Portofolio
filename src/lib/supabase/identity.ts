export function ownerId() {
  return process.env.VERCEL_ENV === "preview"
    ? process.env.PREVIEW_PORTFOLIO_OWNER_ID : process.env.PORTFOLIO_OWNER_ID;
}

// Never build an auth return URL from the request Host, Referer or owner path.
export function authCallback() {
  const origin=process.env.VERCEL_ENV==="preview"
    ? (process.env.VERCEL_URL && "https://"+process.env.VERCEL_URL)
    : process.env.SITE_URL;
  if(!origin) return null;
  try {
    const url=new URL(origin);
    if(url.protocol!=="https:" && !(url.protocol==="http:" && ["localhost","127.0.0.1"].includes(url.hostname))) return null;
    return url.origin+"/api/owner-confirm";
  } catch {return null;}
}
