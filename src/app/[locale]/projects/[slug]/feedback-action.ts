"use server";

import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { storageAdmin } from "@/lib/supabase/storage-admin";
import { feedbackInput } from "@/lib/project-feedback";

export async function submitProjectFeedback(project:string, _state:string, form:FormData) {
  const salt=process.env.PROJECT_FEEDBACK_RATE_SECRET;
  if (!salt || salt.length<32 || process.env.PORTFOLIO_MODE==="demo" || form.get("website")) return "failed";
  const parsed=feedbackInput.safeParse({project,appVersion:form.get("appVersion")??"",appOS:form.get("appOS")??"",kind:form.get("kind"),name:form.get("name"),email:form.get("email"),subject:form.get("subject"),message:form.get("message"),requestKey:form.get("requestKey")});
  if (!parsed.success) return "failed";
  const {kind,name,email,subject,message,requestKey,appVersion,appOS}=parsed.data;
  const requestHeaders=await headers();
  const clientIp=process.env.VERCEL==="1" ? requestHeaders.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() : undefined;
  const requestBucket=createHmac("sha256",salt).update(clientIp || "unknown-client").digest("hex");
  try {
    const {data,error}=await storageAdmin().rpc("submit_project_feedback_v2",{
      project,kind,sender_name:name,sender_email:email,message_subject:subject,message,request_key:requestKey,request_bucket:requestBucket,app_version:appVersion,app_os:appOS,
    });
    return !error && data===true ? "delivered" : "failed";
  } catch { return "failed"; }
}
