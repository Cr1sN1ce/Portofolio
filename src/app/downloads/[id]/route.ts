import { z } from "zod";
import { publicClient } from "@/lib/supabase/public";
import { downloadResponse, externalDownload } from "@/lib/downloads";

export async function GET(_request: Request, {params}: RouteContext<"/downloads/[id]">) {
  const {id} = await params;
  if (!z.uuid().safeParse(id).success) return downloadResponse(404);
  const client = publicClient(false);
  if (!client) return downloadResponse(503);
  const {data,error} = await client.from("release_assets")
    .select("url,external_verified,media_assets(object_path,kind,file_name),project_releases!inner(publication_status,projects!inner(publication_status))")
    .eq("id",id).eq("publication_status","published")
    .eq("project_releases.publication_status","published")
    .eq("project_releases.projects.publication_status","published")
    .maybeSingle().overrideTypes<{url:string | null; external_verified:boolean; media_assets:{object_path:string | null; kind:string; file_name:string | null} | null},{merge:false}>();
  if (error) return downloadResponse(503);
  if (!data) return downloadResponse(404);
  if (data.url) {
    const href = data.external_verified ? externalDownload(data.url) : undefined;
    return href ? downloadResponse(302,href) : downloadResponse(404);
  }
  const asset = data.media_assets;
  if (!asset?.object_path || asset.kind !== "installer") return downloadResponse(404);
  const signed = await client.storage.from("portfolio").createSignedUrl(asset.object_path,60,{download:asset.file_name?.replace(/[\u0000-\u001f\u007f/\\;]/g, "_") || true});
  return signed.error ? downloadResponse(404) : downloadResponse(302,signed.data.signedUrl);
}
