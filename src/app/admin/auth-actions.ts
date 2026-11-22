"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { ownerSession } from "@/lib/supabase/owner";
import { sessionClient } from "@/lib/supabase/session";

export async function login(form: FormData) {
  const data = z.object({email:z.email().max(254),password:z.string().min(1).max(128)}).safeParse(Object.fromEntries(form));
  const client = await sessionClient(true);
  const ownerId = process.env.PORTFOLIO_OWNER_ID;
  if (!client || !ownerId || !data.success) redirect("/admin/login?error=login");
  const result = await client.auth.signInWithPassword(data.data);
  if (result.error || result.data.user.id !== ownerId) {
    if (!result.error) await client.auth.signOut({scope:"local"});
    redirect("/admin/login?error=login");
  }
  redirect("/admin/mfa");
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
  if (!session) redirect("/admin/login");
  const input = z.object({factor:z.uuid(),code:z.string().regex(/^\d{6}$/)}).safeParse(Object.fromEntries(form));
  if (!input.success) redirect("/admin/mfa?error=code");
  const result = await session.client.auth.mfa.challengeAndVerify({factorId:input.data.factor,code:input.data.code});
  if (result.error) redirect("/admin/mfa?error=code");
  redirect("/admin");
}

export async function logout() {
  const client = await sessionClient(true);
  await client?.auth.signOut({scope:"local"});
  redirect("/admin/login");
}
