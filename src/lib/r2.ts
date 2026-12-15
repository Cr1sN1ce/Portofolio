import "server-only";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { SupabaseClient } from "@supabase/supabase-js";

let storage: { client: S3Client; bucket: string } | undefined;

export function r2() {
  if (process.env.VERCEL_ENV === "preview" && process.env.R2_BUCKET_NAME !== "portfolio-files-test")
    throw new Error("Preview storage unavailable");
  if (process.env.VERCEL_ENV === "production" && process.env.R2_BUCKET_NAME !== "portfolio-files")
    throw new Error("Production storage unavailable");
  if (storage) return storage;
  const {
    R2_ACCOUNT_ID,
    R2_ENDPOINT,
    R2_BUCKET_NAME,
    R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY,
    R2_PUBLIC_URL,
    SITE_URL,
  } = process.env;
  if (!R2_BUCKET_NAME || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !(R2_ENDPOINT || R2_ACCOUNT_ID)) {
    throw new Error("R2 configuration is incomplete");
  }
  const endpoint = new URL(R2_ENDPOINT || `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`);
  if (
    endpoint.protocol !== "https:" ||
    !endpoint.hostname.endsWith(".r2.cloudflarestorage.com") ||
    endpoint.username ||
    endpoint.password ||
    endpoint.search ||
    endpoint.hash ||
    endpoint.pathname !== "/"
  ) {
    throw new Error("Invalid Cloudflare R2 S3 endpoint");
  }
  if (
    SITE_URL &&
    [endpoint.origin, R2_PUBLIC_URL && new URL(R2_PUBLIC_URL).origin].includes(new URL(SITE_URL).origin)
  ) {
    throw new Error("R2 origin must differ from the portfolio origin");
  }
  const client = new S3Client({
    region: "auto",
    endpoint: endpoint.origin,
    forcePathStyle: true,
    credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return (storage = { client, bucket: R2_BUCKET_NAME });
}

export type StoredAsset = {
  object_path: string | null;
  provider: string;
  file_name: string | null;
  kind: string;
  mime?: string;
};

export function attachment(name: string) {
  const safe = name.replace(/[\u0000-\u001f\u007f/\\"]/g, "_");
  const ascii = safe.replace(/[^\x20-\x7e]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(safe.toWellFormed()).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16))}`;
}

export async function storedAssetUrl(
  database: SupabaseClient,
  asset: StoredAsset,
  download: boolean,
  previewPdf = false,
) {
  if (!asset.object_path) return null;
  const name = asset.file_name || asset.object_path.split("/").at(-1) || "download";
  if (asset.provider === "supabase") {
    const result = await database.storage
      .from("portfolio")
      .createSignedUrl(
        asset.object_path,
        60,
        download ? { download: name.replace(/[\u0000-\u001f\u007f/\\;]/g, "_") } : undefined,
      );
    return result.data?.signedUrl ?? null;
  }
  if (asset.provider !== "cloudflare_r2") return null;
  const { client, bucket } = r2();
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: asset.object_path,
      ...(previewPdf &&
        !download &&
        asset.kind === "document" &&
        asset.mime === "application/pdf" && {
          ResponseContentDisposition: "inline",
          ResponseContentType: "application/pdf",
        }),
      ...(download && {
        ResponseContentDisposition: attachment(name),
        ResponseContentType: "application/octet-stream",
      }),
    }),
    { expiresIn: 60 },
  );
}
