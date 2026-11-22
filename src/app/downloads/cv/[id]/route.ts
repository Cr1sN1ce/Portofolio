import { z } from "zod";
import { publicClient } from "@/lib/supabase/public";
import { requireOwner } from "@/lib/supabase/owner";
import { downloadResponse } from "@/lib/downloads";

export async function GET(request: Request, {params}: RouteContext<"/downloads/cv/[id]">) {
  const {id} = await params;
  if (!z.uuid().safeParse(id).success) return downloadResponse(404);
  const preview = new URL(request.url).searchParams.get("preview") === "1";
  const client = preview ? await requireOwner() : publicClient(false);
  if (!client) return downloadResponse(503);
  let query = client.from("cv_documents").select("media_assets!inner(object_path,file_name,kind,mime)").eq("id",id);
  if (!preview) query = query.eq("publication_status","published");
  const {data,error} = await query.maybeSingle().overrideTypes<{
    media_assets: {object_path:string | null; file_name:string | null; kind:string; mime:string};
  }, {merge:false}>();
  if (error) return downloadResponse(503);
  const asset = data?.media_assets;
  if (!asset?.object_path || !asset.file_name || asset.kind !== "document" || !["application/pdf","application/vnd.openxmlformats-officedocument.wordprocessingml.document"].includes(asset.mime)) return downloadResponse(404);
  const name = asset.file_name.replace(/[\u0000-\u001f\u007f/\\;]/g, "_");
  const result = await client.storage.from("portfolio").createSignedUrl(asset.object_path,60,{download:name});
  return result.error ? downloadResponse(404) : downloadResponse(302,result.data.signedUrl);
}
