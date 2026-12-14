"use server";

import {ownerId,authCallback} from "@/lib/supabase/identity";
import { headers } from "next/headers";
import { ownerEntry, entryMarker } from "@/lib/owner-entry";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ownerSession } from "@/lib/supabase/owner";
import { sessionClient } from "@/lib/supabase/session";

const denied="Вход не выполнен. Проверьте данные или повторите позже.";

async function entryClient() {
  const entry=ownerEntry();
  if (!entry || (await headers()).get("x-owner-entry")!==entryMarker(entry) || !ownerId()) return null;
  return sessionClient(true);
}

export async function login(_state:string, form: FormData) {
  const data=z.object({email:z.email().max(254),password:z.string().min(1).max(128)}).safeParse(Object.fromEntries(form));
  const client=await entryClient();
  if(!client || !data.success) return denied;
  const result=await client.auth.signInWithPassword(data.data);
  if(result.error || result.data.user.id!==ownerId()){
    if(!result.error) await client.auth.signOut({scope:"local"});
    return denied;
  }
  redirect("/studio/mfa");
}

export async function emailLogin(_state:string, form:FormData) {
  const client=await entryClient();
  const email=process.env.OWNER_LOGIN_EMAIL?.trim().toLowerCase();
  const matches=email && String(form.get("address")).trim().toLowerCase()===email;
  if(form.get("intent")==="send"){
    const emailRedirectTo=authCallback();
    if(client && matches && emailRedirectTo) await client.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo}});
    return "Если адрес разрешён, проверьте почту.";
  }
  const token=String(form.get("token"));
  if(!client || !matches || form.get("intent")!=="verify" || !/^\d{6,10}$/.test(token)) return denied;
  const result=await client.auth.verifyOtp({email,token,type:"email"});
  if(result.error || result.data.user?.id!==ownerId()){
    if(!result.error) await client.auth.signOut({scope:"local"});
    return denied;
  }
  const factors=await client.auth.mfa.listFactors();
  if(factors.error || !factors.data.totp.length){
    await client.auth.signOut({scope:"local"});
    return denied;
  }
  redirect("/studio/mfa");
}

export async function enrollTotp(): Promise<{secret?:string; id?:string; error?:string}> {
  const session = await ownerSession(true);
  if (!session || session.aal === "aal2") return {error:"Сессия недоступна"};
  const factors = await session.client.auth.mfa.listFactors();
  if (factors.error || factors.data.totp.length) return {error:"Используйте настроенный TOTP"};
  const result = await session.client.auth.mfa.enroll({factorType:"totp",issuer:"N1ce Studio",friendlyName:"Owner"});
  if (result.error) return {error:"Не удалось подключить TOTP"};
  return {secret:result.data.totp.secret,id:result.data.id};
}

export async function verifyTotp(form: FormData) {
  const session = await ownerSession(true);
  if (!session) redirect("/");
  const input = z.object({factor:z.uuid(),code:z.string().regex(/^\d{6}$/)}).safeParse(Object.fromEntries(form));
  if (!input.success) redirect("/studio/mfa?error=code");
  const result = await session.client.auth.mfa.challengeAndVerify({factorId:input.data.factor,code:input.data.code});
  if (result.error) redirect("/studio/mfa?error=code");
  redirect("/studio");
}

export async function logout() {
  const client = await sessionClient(true);
  const result = await client?.auth.signOut({scope:"local"});
  if (!result || result.error) throw new Error("Не удалось завершить сеанс. Повторите выход.");
  redirect("/");
}
