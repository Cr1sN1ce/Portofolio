"use server";

import { randomUUID } from "node:crypto";
import {
  CompleteMultipartUploadCommand, CreateMultipartUploadCommand, ListPartsCommand, UploadPartCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { checkMutation, requireOwner } from "@/lib/supabase/owner";
import { storageAdmin } from "@/lib/supabase/storage-admin";
import { webUrl } from "@/lib/admin-schema";
import { partLength, uploadLimit, uploadType } from "@/lib/media-upload";
import { attachment, r2 } from "@/lib/r2";
import { abortUpload, deleteObject, flushR2Deletions, missing, objectSize, verifyR2Digest, verifyR2Format } from "@/lib/r2-upload-server";

const mediaMeta = z.object({
  alt: z.string().trim().max(200),
  poster: z.union([z.literal(""), webUrl]),
});
const prepareSchema = mediaMeta.extend({
  id: z.uuid(), name: z.string().min(1).max(255), bytes: z.number().int().min(1).max(uploadLimit),
  digest: z.string().regex(/^[a-f0-9]{64}$/), replacement: z.uuid().optional(),
});
type Replacement = {id: string; object_path: string | null; mime: string | null; kind: string; sha256: string | null; bytes: number | null};
type ActionResult<T extends object> = Partial<T> & {error?: string};
const failure = {error: "Операция с хранилищем не выполнена. Повторите попытку."};

async function uploadContext(id: string, rateLimit = false) {
  const owner = rateLimit ? await checkMutation() : await requireOwner(true);
  if (!z.uuid().safeParse(id).success) throw new Error("Invalid upload");
  const user = await owner.auth.getClaims();
  const ownerId = user.data?.claims.sub;
  if (!ownerId) throw new Error("Missing upload owner");
  const db = storageAdmin();
  const query = () => db.from("portfolio_r2_uploads");
  const record = await query().select("*").eq("id", id).eq("owner_id", ownerId).maybeSingle();
  if (record.error) throw record.error;
  return {owner, ownerId, db, query, ticket: record.data};
}

export async function prepareMediaUpload(input: unknown) {
  const parsed = prepareSchema.safeParse(input);
  const type = parsed.success ? uploadType(parsed.data.name) : null;
  if (!parsed.success || !type) return {error: "Формат или размер файла не поддерживается."};
  const {id, name, bytes, digest, replacement, alt, poster} = parsed.data;
  try {
    const {owner, ownerId, query, ticket} = await uploadContext(id, true);
    if (ticket) {
      if (ticket.digest !== digest || ticket.bytes !== bytes || ticket.mime !== type.mime || ticket.replacement_id !== (replacement ?? null)) return failure;
      if (ticket.asset_id) return {assetId: ticket.asset_id as string};
      if (ticket.discarded || Date.parse(ticket.expires_at) <= Date.now()) return {error: "Срок загрузки истёк. Выберите файл снова."};
      if (ticket.upload_id) return {uploadId: id};
    }
    const target = replacement
      ? await owner.from("media_assets").select("id,object_path,mime,kind,sha256,bytes").eq("id", replacement)
        .maybeSingle().overrideTypes<Replacement, {merge: false}>()
      : null;
    if (target?.error) throw target.error;
    const asset = target?.data;
    if (replacement && (!asset?.object_path || asset.mime !== type.mime || asset.kind !== type.kind)) {
      return {error: "Для замены выберите файл того же формата."};
    }
    if (asset && asset.sha256 === digest && asset.bytes === bytes) return {assetId: asset.id};
    const matching = await owner.from("media_assets").select("id").eq("provider", "cloudflare_r2").eq("kind", type.kind)
      .eq("mime", type.mime).eq("sha256", digest).eq("bytes", bytes).order("created_at").limit(1).maybeSingle();
    if (matching.error) throw matching.error;
    if (matching.data) return replacement
      ? {error: "Этот файл уже есть в медиатеке. Выберите существующий файл в связанной записи."}
      : {assetId: matching.data.id as string};
    const filename = asset?.object_path?.split("/").at(-1) ?? `asset.${type.extension}`;
    const key = ticket?.object_key ?? `assets/${randomUUID()}/${filename}`;
    const fileName = name.replace(/[\u0000-\u001f\u007f/\\]/g, "_");
    const {client, bucket} = r2();
    if (!ticket) {
      const created = await query().insert({id, owner_id: ownerId, object_key: key, bytes, digest, mime: type.mime,
        kind: type.kind, file_name: fileName, alt, poster: poster || null,
        replacement_id: replacement ?? null, replacement_path: asset?.object_path ?? null});
      if (created.error) return failure;
    }
    const upload = await client.send(new CreateMultipartUploadCommand({
      Bucket: bucket, Key: key, ContentType: type.contentType,
      ...(type.kind === "installer" || type.kind === "document" || type.extension === "svg"
        ? {ContentDisposition: attachment(fileName)} : {}),
    }));
    if (!upload.UploadId) throw new Error("Missing R2 upload ID");
    const bound = await query().update({upload_id: upload.UploadId}).eq("id", id).eq("owner_id", ownerId)
      .is("upload_id", null).eq("discarded", false).gt("expires_at", new Date().toISOString()).select("id").maybeSingle();
    if (bound.error) throw bound.error;
    if (!bound.data) {
      await abortUpload(key, upload.UploadId);
      return failure;
    }
    return {uploadId: id};
  } catch {
    return failure;
  }
}

export async function signMediaPart(id: string, part: number, checksum: string): Promise<ActionResult<{url: string}>> {
  try {
    const {ticket} = await uploadContext(id);
    if (!ticket?.upload_id || ticket.asset_id || ticket.discarded || Date.parse(ticket.expires_at) <= Date.now()) return failure;
    const length = partLength(ticket.bytes, part);
    if (!length || !/^[A-Za-z0-9+/]{22}==$/.test(checksum)) return failure;
    const {client, bucket} = r2();
    const url = await getSignedUrl(client, new UploadPartCommand({
      Bucket: bucket, Key: ticket.object_key, UploadId: ticket.upload_id, PartNumber: part, ContentLength: length,
      ContentMD5: checksum,
    }), {expiresIn: 300, signableHeaders: new Set(["content-length", "content-md5"])});
    return {url};
  } catch {
    return failure;
  }
}

export async function finalizeMediaUpload(id: string): Promise<ActionResult<{assetId: string}>> {
  const started = performance.now();
  try {
    const {db, ownerId, ticket} = await uploadContext(id, true);
    if (!ticket?.upload_id || ticket.discarded || Date.parse(ticket.expires_at) <= Date.now()) return failure;
    if (ticket.asset_id) return {assetId: ticket.asset_id as string};
    const {client, bucket} = r2();
    const location = {Bucket: bucket, Key: ticket.object_key};
    const multipart = {...location, UploadId: ticket.upload_id};
    let storedBytes = await objectSize(ticket.object_key);
    if (storedBytes === null) {
      try {
        const listed = await client.send(new ListPartsCommand(multipart));
        const parts = listed.Parts ?? [];
        if (listed.IsTruncated || !parts.length || partLength(ticket.bytes, parts.length + 1) !== null ||
          parts.some((part, index) => part.PartNumber !== index + 1 || part.Size !== partLength(ticket.bytes, index + 1) || !part.ETag)) {
          return {error: "Размер загруженных частей не совпадает. Повторите передачу."};
        }
        await client.send(new CompleteMultipartUploadCommand({
          ...multipart, MultipartUpload: {Parts: parts.map(({PartNumber, ETag}) => ({PartNumber, ETag}))},
        }));
      } catch (error) {
        // A concurrent completion can consume the upload ID before this request reaches R2.
        if (!missing(error)) throw error;
      }
      storedBytes = await objectSize(ticket.object_key);
    }
    if (storedBytes !== ticket.bytes || !await verifyR2Format(ticket.object_key, ticket.bytes, ticket.mime)) {
      return {error: "Размер или формат сохранённого файла не совпадает. Отмените загрузку и выберите корректный файл."};
    }
    if (!await verifyR2Digest(ticket.object_key, ticket.bytes, ticket.digest)) return failure;
    const result = await db.rpc("finish_portfolio_r2_upload", {ticket_id: id, ticket_owner: ownerId});
    if (result.error || !result.data) return failure;
    await flushR2Deletions(ticket.replacement_path ?? ticket.object_key).catch(() => {});
    updateTag("portfolio");
    revalidatePath("/studio", "layout");
    return {assetId: result.data as string};
  } catch {
    return failure;
  } finally {
    if (process.env.VERCEL_ENV === "preview") {
      console.info("preview_finalize", JSON.stringify({
        durationMs: Math.round(performance.now() - started),
        rssMiB: Math.round(process.memoryUsage.rss() / 1048576),
      }));
    }
  }
}

export async function discardMediaUpload(id: string): Promise<ActionResult<{success: boolean}>> {
  try {
    const {ownerId, query} = await uploadContext(id);
    const result = await query().update({discarded: true}).eq("id", id).eq("owner_id", ownerId)
      .is("asset_id", null).select("object_key,upload_id").maybeSingle();
    if (result.error) throw result.error;
    if (result.data) {
      if (result.data.upload_id) await abortUpload(result.data.object_key, result.data.upload_id);
      await deleteObject(result.data.object_key);
    }
    return {success: true};
  } catch {
    return failure;
  }
}

export async function cleanExpiredUploads() {
  await checkMutation();
  try {
    const db = storageAdmin();
    const {data, error} = await db.from("portfolio_r2_uploads").select("id,object_key,upload_id,asset_id")
      .lt("expires_at", new Date().toISOString()).limit(50);
    if (error) throw error;
    for (const item of data) {
      if (!item.asset_id) {
        if (item.upload_id) await abortUpload(item.object_key, item.upload_id);
        await deleteObject(item.object_key);
      }
      const deleted = await db.from("portfolio_r2_uploads").delete().eq("id", item.id);
      if (deleted.error) throw deleted.error;
    }
    await flushR2Deletions();
  } catch {
    redirect("/studio/media?error=cleanup");
  }
  revalidatePath("/studio/media");
  redirect("/studio/media?cleaned=1");
}

export async function registerExternalMedia(form: FormData) {
  const client = await checkMutation();
  const schema = mediaMeta.extend({kind:z.enum(["image","video"]),url:webUrl});
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/studio/media?error=url");
  const {error} = await client.from("media_assets").insert({...parsed.data,provider:"external",poster:parsed.data.poster || null});
  if (error) redirect("/studio/media?error=save");
  revalidatePath("/studio/media");
  redirect("/studio/media?saved=1");
}

export async function deleteMedia(id: string) {
  const client = await checkMutation();
  if (!z.uuid().safeParse(id).success) redirect("/studio/media?error=delete");
  const result = await client.from("media_assets").delete().eq("id",id).select("object_path,provider").maybeSingle();
  if (result.error || !result.data) redirect("/studio/media?error=used");
  updateTag("portfolio");
  revalidatePath("/studio/media");
  if (result.data.provider === "supabase" && result.data.object_path) {
    const cleanup = await client.storage.from("portfolio").remove([result.data.object_path]);
    if (cleanup.error) redirect("/studio/media?error=legacy-cleanup");
  }
  if (result.data.provider === "cloudflare_r2" && result.data.object_path) {
    try {
      await flushR2Deletions(result.data.object_path);
    } catch {
      redirect("/studio/media?error=cleanup");
    }
  }
}
