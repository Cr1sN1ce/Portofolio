import { ownerEntry } from "@/lib/owner-entry";
import { ownerId, authCallback } from "@/lib/supabase/identity";
import { sessionClient } from "@/lib/supabase/session";

export async function GET(request: Request) {
  const url=new URL(request.url);
  const code=url.searchParams.get("code");
  const headers={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex"};
  const fail=()=>new Response(null,{status:404,headers});
  if(!ownerEntry() || !ownerId() || !process.env.OWNER_LOGIN_EMAIL || !code || code.length>512 ||
    url.origin+url.pathname!==authCallback()) return fail();
  const client=await sessionClient(true);
  if(!client) return fail();
  const result=await client.auth.exchangeCodeForSession(code);
  if(result.error) return fail();
  const factors=await client.auth.mfa.listFactors();
  if(result.data.user?.id!==ownerId() || factors.error || !factors.data.totp.length) {
    await client.auth.signOut({scope:"local"});
    return fail();
  }
  return new Response(null,{status:303,headers:{...headers,Location:"/studio/mfa"}});
}
