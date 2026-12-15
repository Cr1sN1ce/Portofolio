"use server";
import { requireOwner } from "@/lib/supabase/owner";
export async function lookup(raw: string) {
  const client = await requireOwner();
  if (typeof raw !== "string" || raw.length > 80) return [];
  const q = raw.trim().replace(/[^\p{L}\p{N}. -]/gu, "");
  if (q.length < 2) return [];
  const [projects, titles, releases, media] = await Promise.all([
    client
      .from("projects")
      .select("id,slug")
      .ilike("slug", "%" + q + "%")
      .limit(5),
    client
      .from("project_translations")
      .select("project_id,title")
      .ilike("title", "%" + q + "%")
      .limit(5),
    client
      .from("project_releases")
      .select("id,version")
      .ilike("version", "%" + q + "%")
      .limit(5),
    client
      .from("media_assets")
      .select("id,file_name")
      .ilike("file_name", "%" + q + "%")
      .limit(5),
  ]);
  const rows = [
    ...(projects.data || []).map((p) => ({ name: p.slug, href: "/studio/projects/" + p.id })),
    ...(titles.data || []).map((p) => ({ name: p.title, href: "/studio/projects/" + p.project_id })),
    ...(releases.data || []).map((p) => ({ name: p.version, href: "/studio/releases?id=" + p.id })),
    ...(media.data || []).map((p) => ({ name: p.file_name, href: "/studio/media?asset=" + p.id })),
  ];
  return [...new Map(rows.map((r) => [r.href, r])).values()];
}
