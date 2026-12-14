"use server";

import { updateTag, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { checkMutation } from "@/lib/supabase/owner";
import { externalDownload } from "@/lib/downloads";
import { releaseInput } from "@/lib/admin-schema";

export async function saveRelease(input:unknown,id?:string) {
  const client=await checkMutation();
  const parsed=releaseInput.safeParse(input);
  if (!parsed.success || (id && !z.uuid().safeParse(id).success)) return {error:"Проверьте дату, проект и характеристики установщиков."};
  if (parsed.data.assets.some(asset => asset.url && asset.external_verified && asset.publication_status === "published" && !externalDownload(asset.url))) {
    return {error:"Для публикации нужен HTTPS-адрес файла. На GitHub используйте прямую ссылку на asset релиза."};
  }
  const result=await client.rpc("save_portfolio_release",{payload:parsed.data,target:id ?? null});
  if (result.error) return {error:"Релиз не сохранён. Проверьте уникальность версии и комбинаций ОС, архитектуры и формата."};
  updateTag("portfolio");
  revalidatePath("/studio/releases");
  redirect(`/studio/releases?id=${result.data}&saved=1`);
}

export async function deleteRelease(id:string, form:FormData) {
  const client=await checkMutation();
  if (!z.uuid().safeParse(id).success || form.get("confirm") !== "delete") redirect("/studio/releases?failed=1");
  const {error}=await client.from("project_releases").delete().eq("id",id);
  if (error) redirect(`/studio/releases?id=${id}&failed=1`);
  updateTag("portfolio");
  revalidatePath("/studio/releases");
  redirect("/studio/releases");
}
