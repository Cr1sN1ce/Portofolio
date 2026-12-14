import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { flushR2Deletions } from "@/lib/r2-upload-server";

// Foreign keys must permit deletion before touching storage. Use the owner's RLS client.
export async function removeAsset(client: SupabaseClient, id: string, galleryOnly = false) {
  const query = client.from("media_assets").delete().eq("id",id);
  if (galleryOnly) query.in("kind",["image","video"]);
  const {data, error} = await query.select("object_path,provider").maybeSingle();
  if (error?.code === "23503") return "used";
  if (error || !data) return "delete";
  if (!data.object_path) return null;
  try {
    if (data.provider === "supabase") {
      const cleanup = await client.storage.from("portfolio").remove([data.object_path]);
      if (cleanup.error) return "legacy-cleanup";
    } else if (data.provider === "cloudflare_r2") {
      await flushR2Deletions(data.object_path);
    }
  } catch {
    return data.provider === "supabase" ? "legacy-cleanup" : "cleanup";
  }
  return null;
}
