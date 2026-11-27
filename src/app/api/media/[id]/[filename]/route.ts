import { z } from "zod";
import { publicClient } from "@/lib/supabase/public";
import { ownerSession } from "@/lib/supabase/owner";
import { storedAssetUrl } from "@/lib/r2";
import { downloadResponse } from "@/lib/downloads";

export async function GET(request: Request, {params}: RouteContext<"/api/media/[id]/[filename]">) {
  const {id, filename} = await params;
  if (!z.uuid().safeParse(id).success) return downloadResponse(404);
  const query = new URL(request.url).searchParams;
  const preview = query.get("preview") === "1";
  const session = preview ? await ownerSession() : null;
  if (preview && session?.aal !== "aal2") return downloadResponse(404);
  if (session && (await session.client.rpc("is_portfolio_owner")).data !== true) return downloadResponse(404);
  const client = session?.client ?? publicClient(false);
  if (!client) return downloadResponse(404);
  const {data} = await client.from("media_assets").select("object_path,kind,provider,file_name,mime")
    .eq("id", id).maybeSingle();
  if (!data?.object_path || data.object_path.split("/").at(-1) !== filename || (!preview && data.kind === "document")) {
    return downloadResponse(404);
  }
  const download = query.get("download") === "1" || data.kind === "installer" || data.kind === "document" ||
    (data.provider === "supabase" && (data.mime === "image/svg+xml" || /\.(svg|html?)$/i.test(filename)));
  const signed = await storedAssetUrl(client, data, download).catch(() => null);
  return signed ? downloadResponse(302, signed) : downloadResponse(404);
}
