import "server-only";
import { createHash } from "node:crypto";
import {
  AbortMultipartUploadCommand, DeleteObjectCommand, GetObjectCommand, HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { fileTypeFromBuffer } from "file-type";
import { r2 } from "./r2";
import { storageAdmin } from "./supabase/storage-admin";
import { verifyDocumentRanges } from "./document-format";

export function missing(error: unknown) {
  return error instanceof Error && ["NoSuchKey", "NotFound", "NoSuchUpload"].includes(error.name);
}

export async function abortUpload(key: string, uploadId: string) {
  const {client, bucket} = r2();
  await client.send(new AbortMultipartUploadCommand({Bucket: bucket, Key: key, UploadId: uploadId}))
    .catch(error => { if (!missing(error)) throw error; });
}

export async function deleteObject(key: string) {
  const {client, bucket} = r2();
  await client.send(new DeleteObjectCommand({Bucket: bucket, Key: key}));
}

export async function flushR2Deletions(key?: string) {
  const db = storageAdmin();
  let query = db.from("portfolio_r2_deletions").select("object_key");
  if (key) query = query.eq("object_key", key);
  const {data, error} = await query.order("created_at").limit(50);
  if (error) throw error;
  for (const item of data) {
    await deleteObject(item.object_key);
    const removed = await db.from("portfolio_r2_deletions").delete().eq("object_key", item.object_key);
    if (removed.error) throw removed.error;
  }
}

export async function objectSize(key: string) {
  const {client, bucket} = r2();
  try {
    const head = await client.send(new HeadObjectCommand({Bucket: bucket, Key: key}));
    return head.ContentLength;
  } catch (error) {
    if (missing(error)) return null;
    throw error;
  }
}

export async function verifyR2Format(key: string, bytes: number, mime: string) {
  const {client, bucket} = r2();
  const read = async (offset: number, size: number) => {
    const end = Math.min(bytes, offset + size) - 1;
    if (end < offset) return Buffer.alloc(0);
    const result = await client.send(new GetObjectCommand({
      Bucket: bucket, Key: key, Range: `bytes=${offset}-${end}`,
    }));
    if (!result.Body || result.ContentLength !== end - offset + 1) throw new Error("Unexpected R2 range");
    return Buffer.from(await result.Body.transformToByteArray());
  };
  if (mime === "application/pdf" || mime.includes("openxmlformats")) {
    return verifyDocumentRanges(read, bytes, mime);
  }
  const prefix = await read(0, 8192);
  if (mime === "image/svg+xml") return /^(?:\s|\uFEFF)*(?:<\?xml[^?]*\?>\s*)?(?:<!--[\s\S]*?-->\s*)*<svg(?:\s|>)/i.test(prefix.toString("utf8"));
  if(mime==="application/msix")return prefix.subarray(0,4).toString("hex")==="504b0304";
  if(mime==="application/vnd.appimage")return prefix.subarray(0,4).toString("hex")==="7f454c46"&&prefix.subarray(8,10).toString()==="AI";
  if(mime==="application/x-rpm")return prefix.subarray(0,4).toString("hex")==="edabeedb";
  if(mime==="application/vnd.debian.binary-package")return prefix.subarray(0,21).toString()==="!<arch>\ndebian-binary";
  if(mime==="application/vnd.apple.installer+xml")return prefix.subarray(0,4).toString()==="xar!";
  const detected = await fileTypeFromBuffer(prefix).catch(() => undefined);
  if (detected?.mime === mime) return true;
  if (mime === "application/vnd.rar") return detected?.ext === "rar";
  if (mime === "application/x-msi") return prefix.subarray(0, 8).toString("hex") === "d0cf11e0a1b11ae1";
  if (mime === "application/vnd.android.package-archive") return prefix.subarray(0, 4).toString("hex") === "504b0304";
  if (mime === "application/x-apple-diskimage") return bytes >= 512 && (await read(bytes - 512, 4)).toString() === "koly";
  return mime === "application/zip" && prefix.subarray(0, 4).toString("hex") === "504b0304";
}

export async function verifyR2Digest(key: string, bytes: number, expected: string) {
  const {client, bucket} = r2();
  const {Body} = await client.send(new GetObjectCommand({Bucket: bucket, Key: key}));
  if (!Body) return false;
  const reader = Body.transformToWebStream().getReader();
  const hash = createHash("sha256");
  let size = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > bytes) {
        await reader.cancel();
        return false;
      }
      hash.update(value);
    }
    return size === bytes && hash.digest("hex") === expected;
  } finally {
    reader.releaseLock();
  }
}
