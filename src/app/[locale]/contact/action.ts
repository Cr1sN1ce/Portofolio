"use server";

import { z } from "zod";
import { publicClient } from "@/lib/supabase/public";

export async function submitContact(_state: string, form:FormData) {
  if (form.get("website")) return "failed";
  const schema = z.object({name:z.string().trim().min(1).max(100),email:z.email().max(254),message:z.string().trim().min(10).max(4000)});
  const input=schema.safeParse(Object.fromEntries(form));
  const client=process.env.PORTFOLIO_MODE === "demo" ? null : publicClient(false);
  if (!client || !input.success) return "failed";
  try {
    const {data,error}=await client.rpc("submit_portfolio_contact",{sender_name:input.data.name,sender_email:input.data.email,message:input.data.message});
    return !error && data === true ? "delivered" : "failed";
  } catch {
    return "failed";
  }
}
