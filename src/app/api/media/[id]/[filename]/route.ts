import { z } from "zod";
import { publicClient } from "@/lib/supabase/public";
import { ownerSession } from "@/lib/supabase/owner";

const headers = {"Cache-Control":"private, no-store", "X-Robots-Tag":"noindex"};
export async function GET(request: Request, {params}:RouteContext<"/api/media/[id]/[filename]">) {
  const {id, filename} = await params;
  if (!z.uuid().safeParse(id).success) return new Response(null,{status:404,headers});
  const preview = new URL(request.url).searchParams.get("preview") === "1";
  const session = preview ? await ownerSession() : null;
  const client = preview ? (session?.aal === "aal2" ? session.client : null) : publicClient(false);
  if (!client) return new Response(null,{status:404,headers});
  const {data} = await client.from("media_assets").select("object_path,kind").eq("id",id).maybeSingle();
  if (!data?.object_path || data.kind === "document" || data.object_path.split("/").at(-1) !== filename) return new Response(null,{status:404,headers});
  const result = await client.storage.from("portfolio").createSignedUrl(data.object_path,60,data.kind === "installer" ? {download:filename} : undefined);
  if (result.error) return new Response(null,{status:404,headers});
  return new Response(null,{status:302,headers:{...headers, Location:result.data.signedUrl}});
}
