import "server-only";

import {createHmac,randomInt,randomUUID} from "node:crypto";
import {feedbackPlatformNames} from "@/lib/project-feedback";

export type DeliveryChannel="telegram"|"email";
export type DeliveryResult="sent"|"failed"|"unknown";
export type FeedbackJob={message_id:string;attempts:number;project_slug:string;feedback_kind:string;subject:string;body:string;app_version?:string|null;app_os?:string|null};
export type DeliveryTarget={channel:"telegram";token:string;chatId:string}|{channel:"email";apiKey:string;from:string;to:string};
export type ChannelStatus="disabled"|"not_configured"|"verification_required"|"ready";

export function feedbackDeliveryEnabled() {
  return process.env.PROJECT_FEEDBACK_DELIVERY==="enabled"
    && process.env.VERCEL_ENV!=="preview" && process.env.PORTFOLIO_MODE!=="demo" && process.env.NODE_ENV!=="test";
}

export function feedbackTargets():DeliveryTarget[] {
  if (!feedbackDeliveryEnabled() || !recipientSecret()) return [];
  const targets:DeliveryTarget[]=[];
  const {TELEGRAM_BOT_TOKEN:token,PROJECT_FEEDBACK_CHAT_ID:chatId,PROJECT_FEEDBACK_RESEND_KEY:apiKey,PROJECT_FEEDBACK_FROM:from,PROJECT_FEEDBACK_TO:to}=process.env;
  if (token && /^\d+:[\w-]{20,}$/.test(token) && chatId && /^[1-9]\d{0,18}$/.test(chatId)) targets.push({channel:"telegram",token,chatId});
  const mailbox=/^[A-Za-z0-9._+%'=-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
  if (apiKey && from && to && from.length<=254 && to.length<=254 && mailbox.test(from) && mailbox.test(to))
    targets.push({channel:"email",apiKey,from,to});
  return targets;
}

function recipientSecret() {
  const secret=process.env.PROJECT_FEEDBACK_RECIPIENT_SECRET;
  return secret && secret.length>=32 ? secret : undefined;
}

export function feedbackRecipientFingerprint(target:DeliveryTarget,secret=recipientSecret()) {
  if (!secret) throw new Error("Recipient verification is not configured.");
  // Include provider credential and sender, so changing any configured value invalidates old proof.
  const targetIdentity=target.channel==="telegram"
    ? [target.channel,target.chatId,target.token]
    : [target.channel,target.from,target.to,target.apiKey];
  return createHmac("sha256",secret).update(JSON.stringify(["recipient-v1",...targetIdentity])).digest("hex");
}

export function feedbackChallengeHash(fingerprint:string,code:string,secret=recipientSecret()) {
  if (!secret) throw new Error("Recipient verification is not configured.");
  return createHmac("sha256",secret).update(JSON.stringify(["challenge-v1",fingerprint,code])).digest("hex");
}

export function createFeedbackChallenge() {
  return randomInt(0,100_000_000).toString().padStart(8,"0");
}

export function feedbackRecipientLabel(target:DeliveryTarget) {
  if (target.channel==="telegram") return "••••"+target.chatId.slice(-4);
  const [box,domain]=target.to.split("@");
  return box.slice(0,1)+"••••@"+domain;
}

async function sendPrivate(target:DeliveryTarget, subject:string, body:string, key:string, send:typeof fetch):Promise<DeliveryResult> {
  const common={method:"POST",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(6000)} as const;
  try {
    const response=target.channel==="telegram"
      ? await send(`https://api.telegram.org/bot${target.token}/sendMessage`,{...common,headers:{"Content-Type":"application/json"},
        body:JSON.stringify({chat_id:target.chatId,text:body,link_preview_options:{is_disabled:true},protect_content:true})})
      : await send("https://api.resend.com/emails", {...common,headers:{"Content-Type":"application/json",Authorization:`Bearer ${target.apiKey}`,
        "Idempotency-Key":key},body:JSON.stringify({from:target.from,to:[target.to],subject,text:body})});
    if (target.channel==="email" && response.ok) return "sent";
    if (target.channel==="telegram" && response.ok) {
      const data:unknown=await response.json();
      if (data && typeof data==="object" && "ok" in data && data.ok===true) return "sent";
      return "unknown";
    }
    if (response.status>=400 && response.status<500 && response.status!==408 && response.status!==409) return "failed";
    // Telegram lacks a key, and the email provider retains keys only temporarily.
    // Never replay a request automatically when the provider may have accepted it.
    return "unknown";
  } catch {
    return "unknown";
  }
}

export function deliverProjectFeedback(target:DeliveryTarget,job:FeedbackJob,send:typeof fetch=fetch) {
  // Personal contact and full text remain in the owner-only inbox.
  const os=job.app_os && (Object.hasOwn(feedbackPlatformNames,job.app_os)
    ? feedbackPlatformNames[job.app_os as keyof typeof feedbackPlatformNames] : job.app_os);
  const metadata=[job.app_version && "Version: "+job.app_version,os && "OS: "+os].filter(Boolean).join(" | ");
  const body=`Project feedback: ${job.project_slug} (${job.feedback_kind})${metadata?"\n"+metadata:""}\n\n${job.subject+"\n"+job.body.slice(0,2600)}\n\nOpen N1ce Studio → Inbox to reply.\nReference: ${job.message_id}`;
  return sendPrivate(target,`Project feedback: ${job.project_slug}`,body,`portfolio-feedback/${job.message_id}`,send);
}

export function sendFeedbackVerification(target:DeliveryTarget,code:string,send:typeof fetch=fetch) {
  return sendPrivate(target,"N1ce Studio verification code",
    `N1ce Studio verification code: ${code}\n\nEnter this in Studio within 10 minutes. Do not share this code. If you did not request it, ignore this message.`,
    "portfolio-feedback-verification/"+randomUUID(),send);
}
