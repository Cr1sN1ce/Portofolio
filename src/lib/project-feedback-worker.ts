import "server-only";

import { storageAdmin } from "@/lib/supabase/storage-admin";
import {
  deliverProjectFeedback,feedbackTargets,feedbackRecipientFingerprint,feedbackRecipientLabel,feedbackDeliveryEnabled,
  type DeliveryTarget,type ChannelStatus,type FeedbackJob,type DeliveryResult,
} from "@/lib/project-feedback-delivery";
import { feedbackChannels } from "@/lib/project-feedback";

type DeliveryDb=ReturnType<typeof storageAdmin>;

export async function feedbackChannelSettings() {
  const enabled=feedbackDeliveryEnabled();
  const targets=feedbackTargets();
  let confirmed: {channel:string;fingerprint:string;confirmed_at:string|null}[]=[];
  if (targets.length) {
    try {
      const result=await storageAdmin().from("project_feedback_recipients").select("channel,fingerprint,confirmed_at").not("confirmed_at","is",null);
      if (!result.error && result.data) confirmed=result.data;
    } catch { /* Fail closed if migration or DB is not available. */ }
  }
  return feedbackChannels.map(channel=>{
    const target=targets.find(item=>item.channel===channel);
    const status:ChannelStatus=!enabled?"disabled":!target?"not_configured":
      confirmed.some(row=>row.channel===channel && row.fingerprint===feedbackRecipientFingerprint(target) && row.confirmed_at)?"ready":"verification_required";
    return {channel,status,recipient:target ? feedbackRecipientLabel(target) : undefined};
  });
}

export async function processFeedbackChannel(
  client:DeliveryDb,target:DeliveryTarget,fingerprint:string,messageId?:string,
  send:(target:DeliveryTarget,job:FeedbackJob)=>Promise<DeliveryResult>=deliverProjectFeedback,
) {
  const {data,error}=await client.rpc("claim_project_feedback_v2",{
    target_channel:target.channel,target_fingerprint:fingerprint,target_message:messageId??null,
  });
  if (error || !Array.isArray(data)) return {ok:false,states:[] as DeliveryResult[]};
  const results=await Promise.all((data as FeedbackJob[]).map(async job=>{
    let state:DeliveryResult;
    try {state=await send(target,job);} catch {state="unknown";}
    const next=new Date(Date.now()+Math.min(1800,60*2**job.attempts)*1000).toISOString();
    // Compare-and-set ownership: a stale run must never overwrite a newer decision.
    const {data:saved,error}=await client.from("project_feedback_delivery")
      .update({state,next_attempt_at:next,updated_at:new Date().toISOString()})
      .eq("message_id",job.message_id).eq("channel",target.channel).eq("state","sending").eq("attempts",job.attempts)
      .select("message_id").maybeSingle();
    return {ok:!error && Boolean(saved),state};
  }));
  return {ok:results.every(item=>item.ok),states:results.map(item=>item.state)};
}
