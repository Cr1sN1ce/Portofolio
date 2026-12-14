"use server";

import { updateTag, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { checkMutation } from "@/lib/supabase/owner";
import { cvInput } from "@/lib/cv";

export async function saveCv(id: string | null, form: FormData) {
  const client = await checkMutation();
  const input = cvInput.safeParse({...Object.fromEntries(form), is_default: form.get("is_default") === "on" && form.get("publication_status") === "published"});
  if (!input.success || (id && !z.uuid().safeParse(id).success)) redirect("/studio/cv?error=1");
  const asset = await client.from("media_assets").select("id").eq("id",input.data.media_asset_id).eq("kind","document").maybeSingle();
  if (asset.error || !asset.data) redirect("/studio/cv?error=1");
  const values = {...input.data, updated_at:new Date().toISOString()};
  const query = id ? client.from("cv_documents").update(values).eq("id",id) : client.from("cv_documents").insert(values);
  const {data,error} = await query.select("id").maybeSingle();
  if (error || !data) redirect("/studio/cv?error=1");
  updateTag("portfolio");
  revalidatePath("/studio/cv");
  redirect("/studio/cv?saved=1");
}

export async function deleteCv(id: string, form: FormData) {
  const client = await checkMutation();
  if (!z.uuid().safeParse(id).success || form.get("confirm") !== "delete") redirect("/studio/cv?error=1");
  const {data,error} = await client.from("cv_documents").delete().eq("id",id).select("id").maybeSingle();
  if (error || !data) redirect("/studio/cv?error=1");
  updateTag("portfolio");
  revalidatePath("/studio/cv");
  redirect("/studio/cv?saved=1");
}
