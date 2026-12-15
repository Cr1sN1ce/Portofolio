import { countEvent } from "@/lib/studio-count";
import { storedAssetUrl, type StoredAsset } from "@/lib/r2";
import { z } from "zod";
import { publicClient } from "@/lib/supabase/public";
import { requireOwner } from "@/lib/supabase/owner";
import { downloadResponse } from "@/lib/downloads";

export async function GET(request: Request, { params }: RouteContext<"/downloads/cv/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return downloadResponse(404);
  const preview = new URL(request.url).searchParams.get("preview") === "1";
  const client = preview ? await requireOwner() : publicClient(false);
  if (!client) return downloadResponse(503);
  let query = client
    .from("cv_documents")
    .select("media_assets!inner(object_path,file_name,kind,mime,provider)")
    .eq("id", id);
  if (!preview) query = query.eq("publication_status", "published");
  const { data, error } = await query.maybeSingle().overrideTypes<
    {
      media_assets: StoredAsset & { mime: string };
    },
    { merge: false }
  >();
  if (error) return downloadResponse(503);
  const asset = data?.media_assets;
  if (
    !asset?.object_path ||
    !asset.file_name ||
    asset.kind !== "document" ||
    !["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"].includes(
      asset.mime,
    )
  )
    return downloadResponse(404);
  const inline =
    preview && asset.mime === "application/pdf" && new URL(request.url).searchParams.get("inline") === "1";
  const signed = await storedAssetUrl(client, asset, !inline, inline).catch(() => null);
  if (signed && !preview) countEvent("cv", id);
  return signed ? downloadResponse(302, signed) : downloadResponse(404);
}
