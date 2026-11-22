"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { checkMutation } from "@/lib/supabase/owner";
import { supabaseConfig } from "@/lib/supabase/config";
import { webUrl } from "@/lib/admin-schema";
import { uploadBucket, uploadLimit, documentLimit, uploadType, tusEndpoint } from "@/lib/media-upload";
import { verifyMedia } from "@/lib/verify-media";

const mediaMeta = z.object({
  alt: z.string().trim().max(200),
  poster: z.union([z.literal(""), webUrl]),
});

export async function prepareMediaUpload(input: unknown) {
  const client = await checkMutation();
  const parsed = mediaMeta.extend({ name: z.string().max(255), bytes: z.number().int().min(1).max(uploadLimit) }).safeParse(input);
  const type = parsed.success ? uploadType(parsed.data.name) : null;
  const config = supabaseConfig();
  if (!parsed.success || !type || !config || (type.kind === "document" && parsed.data.bytes > documentLimit)) return { error: "Формат или размер файла не поддерживается." };
  const endpoint = tusEndpoint(config.url, process.env.SUPABASE_STORAGE_UPLOAD_URL);
  const id = randomUUID();
  const path = `incoming/${id}/asset.${type.extension}`;
  const { error } = await client.from("portfolio_uploads").insert({
    id, object_path: path, bytes: parsed.data.bytes, mime: type.mime, kind: type.kind,
    alt: parsed.data.alt, poster: parsed.data.poster || null,
    ...(["document","installer"].includes(type.kind) ? {file_name:parsed.data.name.replace(/[\u0000-\u001f\u007f/\\]/g, "_")} : {}),
  });
  if (error) return { error: "Не удалось подготовить загрузку." };
  const signed = await client.storage.from(uploadBucket).createSignedUploadUrl(path, { upsert: false });
  if (signed.error) {
    await client.from("portfolio_uploads").delete().eq("id", id);
    return { error: "Storage не разрешил загрузку." };
  }
  return { ticket: { id, path, endpoint, token: signed.data.token, publicKey: config.key, contentType: type.contentType } };
}

export async function finalizeMediaUpload(id: string) {
  const client = await checkMutation();
  if (!z.uuid().safeParse(id).success) return { error: "Недопустимая загрузка." };
  const record = await client.from("portfolio_uploads").select("object_path,bytes,mime,kind")
    .eq("id", id).eq("discarded", false).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (record.error) return { error: "Не удалось получить данные загрузки." };
  if (!record.data) {
    const previous = await client.from("media_assets").select("id").eq("id", id).maybeSingle();
    return previous.data ? { success: true } : { error: "Загрузка отменена или истекла." };
  }
  const { object_path, bytes, mime, kind } = record.data;
  const bucket = client.storage.from(uploadBucket);
  const signed = await bucket.createSignedUrl(object_path, 60);
  if (signed.error) return { error: "Файл ещё недоступен. Продолжите загрузку." };
  let digest: string | null;
  try {
    const response = await fetch(signed.data.signedUrl, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(90_000) });
    if (!response.ok) return { error: "Storage временно недоступен." };
    const storedMime = response.headers.get("content-type")?.split(";")[0];
    const expected = kind === "installer" ? "application/octet-stream" : mime;
    digest = await verifyMedia(response, bytes, storedMime === expected ? mime : "");
  } catch {
    return { error: "Проверка прервана. Повторите попытку." };
  }
  if (!digest) return { error: "Размер, заголовок или сигнатура файла не совпадают. Отмените загрузку и выберите корректный файл." };
  const result = await client.rpc("finalize_portfolio_upload", { upload_id: id, digest });
  if (result.error || !result.data) return { error: "Не удалось добавить проверенный файл в медиатеку." };
  revalidatePath("/admin/media");
  if (kind === "document") revalidatePath("/admin/cv");
  if (kind === "installer") revalidatePath("/admin/releases");
  return { success: true };
}

export async function discardMediaUpload(id: string) {
  const client = await checkMutation();
  if (!z.uuid().safeParse(id).success) return { error: "Недопустимая загрузка." };
  const record = await client.from("portfolio_uploads").update({ discarded: true }).eq("id", id).select("object_path").maybeSingle();
  if (record.error || !record.data) return { error: "Не удалось отменить загрузку." };
  await client.storage.from(uploadBucket).remove([record.data.object_path]);
  return { success: true };
}

export async function cleanExpiredUploads() {
  const client = await checkMutation();
  const { data, error } = await client.from("portfolio_uploads").select("id,object_path")
    .lt("expires_at", new Date().toISOString()).limit(100);
  if (error) redirect("/admin/media?error=cleanup");
  if (data.length) {
    const removed = await client.storage.from(uploadBucket).remove(data.map(item => item.object_path));
    if (removed.error) redirect("/admin/media?error=cleanup");
    const deleted = await client.from("portfolio_uploads").delete().in("id", data.map(item => item.id));
    if (deleted.error) redirect("/admin/media?error=cleanup");
  }
  revalidatePath("/admin/media");
  redirect("/admin/media?cleaned=1");
}

export async function registerExternalMedia(form: FormData) {
  const client = await checkMutation();
  const schema = mediaMeta.extend({kind:z.enum(["image","video"]),url:webUrl});
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/admin/media?error=url");
  const {error} = await client.from("media_assets").insert({...parsed.data,poster:parsed.data.poster || null});
  if (error) redirect("/admin/media?error=save");
  revalidatePath("/admin/media");
  redirect("/admin/media?saved=1");
}

export async function deleteMedia(id: string) {
  const client = await checkMutation();
  if (!z.uuid().safeParse(id).success) redirect("/admin/media?error=delete");
  const result = await client.from("media_assets").delete().eq("id",id).select("object_path").maybeSingle();
  if (result.error || !result.data) redirect("/admin/media?error=used");
  if (result.data.object_path) {
    const cleanup = await client.storage.from("portfolio").remove([result.data.object_path]);
    if (cleanup.error) {
      console.error("Portfolio object cleanup failed",result.data.object_path);
      redirect("/admin/media?error=cleanup");
    }
  }
  updateTag("portfolio");
  revalidatePath("/admin/media");
}
