import {timingSafeEqual} from "node:crypto";
import {feedbackDeliveryEnabled,feedbackTargets,feedbackRecipientFingerprint} from "@/lib/project-feedback-delivery";
import {processFeedbackChannel} from "@/lib/project-feedback-worker";
import {storageAdmin} from "@/lib/supabase/storage-admin";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const noStore={"Cache-Control":"no-store","X-Robots-Tag":"noindex"};

export async function GET(request:Request) {
  const secret=process.env.CRON_SECRET;
  if (!secret || secret.length<24 || !feedbackDeliveryEnabled())
    return new Response(null,{status:404,headers:noStore});
  const expected=Buffer.from("Bearer "+secret);
  const actual=Buffer.from(request.headers.get("authorization") ?? "");
  if (actual.length!==expected.length || !timingSafeEqual(actual,expected))
    return new Response(null,{status:401,headers:noStore});
  try {
    const targets=feedbackTargets();
    if (!targets.length) return new Response(null,{status:204,headers:noStore});
    const client=storageAdmin();
    const outcomes=await Promise.allSettled(targets.map(target=>processFeedbackChannel(client,target,feedbackRecipientFingerprint(target))));
    return new Response(null,{status:outcomes.every(result=>result.status==="fulfilled"&&result.value.ok)?204:503,headers:noStore});
  } catch { return new Response(null,{status:503,headers:noStore}); }
}
