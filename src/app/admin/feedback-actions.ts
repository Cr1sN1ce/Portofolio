"use server";

import {redirect} from "next/navigation";
import {revalidatePath} from "next/cache";
import {z} from "zod";
import {requireOwner} from "@/lib/supabase/owner";
import {storageAdmin} from "@/lib/supabase/storage-admin";
import {feedbackChannels} from "@/lib/project-feedback";
import {feedbackTargets,feedbackRecipientFingerprint,feedbackChallengeHash,createFeedbackChallenge,sendFeedbackVerification} from "@/lib/project-feedback-delivery";
import {processFeedbackChannel} from "@/lib/project-feedback-worker";

type ActionMessage="unavailable"|"code_sent"|"verified"|"no_claim"|"action_failed"|"action_unknown"|"action_sent"|"bad_code";
const channelInput=z.enum(feedbackChannels);

function finish(status:ActionMessage,back?:string) {
  revalidatePath("/studio");
  const target=back && /^\/studio\?[^#]*#inbox$/.test(back) ? back : "/studio?#inbox";
  const url=new URL(target,"https://local.invalid");
  url.searchParams.set("feedbackResult",status);
  redirect(url.pathname+"?"+url.searchParams.toString()+"#inbox");
}

async function canMutate(client:Awaited<ReturnType<typeof requireOwner>>) {
  try {
    const {data,error}=await client.rpc("allow_portfolio_mutation");
    return !error && data===true;
  } catch { return false; }
}

export async function requestFeedbackRecipientCode(form:FormData) {
  const owner=await requireOwner(true);
  const channel=channelInput.safeParse(form.get("channel")).data;
  const target=feedbackTargets().find(item=>item.channel===channel);
  if (!target || form.get("authorize")!=="yes" || !await canMutate(owner)) return finish("unavailable");
  let status:ActionMessage="unavailable";
  try {
    const fingerprint=feedbackRecipientFingerprint(target);
    const code=createFeedbackChallenge();
    const {data,error}=await storageAdmin().rpc("request_project_feedback_recipient",{
      target_channel:target.channel,target_fingerprint:fingerprint,code_hash:feedbackChallengeHash(fingerprint,code),
    });
    if (!error && data===true) {
      const delivered=await sendFeedbackVerification(target,code);
      status=delivered==="sent"?"code_sent":delivered==="unknown"?"action_unknown":"action_failed";
    }
  } catch { /* Never expose provider diagnostics, destination, or challenge. */ }
  finish(status);
}

export async function verifyFeedbackRecipientCode(form:FormData) {
  const owner=await requireOwner(true);
  const channel=channelInput.safeParse(form.get("channel")).data;
  const code=z.string().trim().regex(/^\d{8}$/).safeParse(form.get("code")).data;
  const target=feedbackTargets().find(item=>item.channel===channel);
  if (!target || !code || !await canMutate(owner)) return finish("unavailable");
  let status:ActionMessage="bad_code";
  try {
    const fingerprint=feedbackRecipientFingerprint(target);
    const {data,error}=await storageAdmin().rpc("verify_project_feedback_recipient",{
      target_channel:target.channel,target_fingerprint:fingerprint,code_hash:feedbackChallengeHash(fingerprint,code),
    });
    if (!error && data===true) status="verified";
    if (error) status="unavailable";
  } catch {status="unavailable";}
  finish(status);
}

export async function dispatchFeedbackMessage(messageId:string,back:string,form:FormData) {
  const owner=await requireOwner(true);
  const id=z.uuid().safeParse(messageId).data;
  const channel=channelInput.safeParse(form.get("channel")).data;
  const target=feedbackTargets().find(item=>item.channel===channel);
  if (!id || !target || !await canMutate(owner)) return finish("unavailable",back);
  let status:ActionMessage="unavailable";
  try {
    const outcome=await processFeedbackChannel(storageAdmin(),target,feedbackRecipientFingerprint(target),id);
    if (outcome.ok) status=outcome.states[0]==="sent"?"action_sent":outcome.states[0]==="unknown"?"action_unknown":
      outcome.states[0]==="failed"?"action_failed":"no_claim";
  } catch { /* Keep the inbox usable when the worker or provider is unavailable. */ }
  finish(status,back);
}
