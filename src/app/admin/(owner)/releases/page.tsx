import { publicClient } from "@/lib/supabase/public";
import { CopyRelease } from "@/components/admin/copy-release";
import { getFormText } from "@/app/admin/form-messages";
import { channel } from "@/lib/studio-links";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireOwner } from "@/lib/supabase/owner";
import { UploadQueue } from "@/components/admin/queue";
import { ReleaseEditor } from "@/components/admin/release-editor";
import { releaseInput } from "@/lib/admin-schema";

export default async function Releases({ searchParams }: PageProps<"/admin/releases">) {
  const tr = await getFormText();

  const client = await requireOwner();
  const query = await searchParams;
  const id = typeof query.id === "string" ? query.id : undefined;
  if (id && !z.uuid().safeParse(id).success) notFound();
  const [projects, installers, releases, selected] = await Promise.all([
    client.from("projects").select("id,slug,project_links(kind,url),studio_sync(metadata)").order("slug"),
    client.from("media_assets").select("id,alt,object_path,file_name").eq("kind", "installer"),
    client
      .from("project_releases")
      .select("id,version,released_on,projects(slug)")
      .order("released_on", { ascending: false })
      .overrideTypes<
        { id: string; version: string; released_on: string; projects: { slug: string } | null }[],
        { merge: false }
      >(),
    id
      ? client
          .from("project_releases")
          .select(
            "project_id,title,requirements,github_url,recommended,archived,version,channel,publication_status,released_on,notes,notes_locale,release_assets(distribution,asset_id,url,external_verified,publication_status,portable,signature_info,bytes,sha256,os,architecture,format)",
          )
          .eq("id", id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (projects.error || installers.error || releases.error || selected.error) throw new Error(tr("m151"));
  if (id && !selected.data) notFound();
  const published = id
    ? await publicClient(false)
        ?.from("release_assets")
        .select(
          "id,sha256,os,architecture,format,project_releases!inner(publication_status,projects!inner(publication_status))",
        )
        .eq("release_id", id)
        .eq("publication_status", "published")
        .eq("project_releases.publication_status", "published")
        .eq("project_releases.projects.publication_status", "published")
    : null;
  const initial = selected.data
    ? releaseInput.parse({ ...selected.data, assets: selected.data.release_assets })
    : {
        project_id: projects.data.some((p) => p.id === query.project) ? String(query.project) : "",
        version: "",
        channel: "stable" as const,
        publication_status: "draft" as const,
        released_on: "",
        notes: "",
        notes_locale: null,
        assets: [],
      };
  return (
    <section className="admin-panel">
      <h1>{tr("m14")}</h1>
      {query.saved && <p role="status">{tr("m152")}</p>}
      {query.failed && <p role="alert">{tr("m100")}</p>}
      <div className="actions">
        <Link className="site-button secondary" href="/studio/releases">
          {tr("m6")}
        </Link>
        {releases.data.map((release) => (
          <Link className="site-button secondary" key={release.id} href={`/studio/releases?id=${release.id}`}>
            {release.projects?.slug} · {release.version}
          </Link>
        ))}
      </div>
      <details id="upload" open={query.upload === "1"}>
        <summary>{tr("m153")}</summary>
        <UploadQueue installers />
      </details>
      {!!published?.data?.length && (
        <section>
          <h2>{tr("publishedFiles")}</h2>
          {published.data.map((file) => (
            <div key={file.id}>
              <strong>
                {file.os} · {file.architecture} · {file.format}
              </strong>
              <CopyRelease id={file.id} sha={file.sha256} />
            </div>
          ))}
        </section>
      )}
      <ReleaseEditor
        key={id ?? "new"}
        id={id}
        initial={initial}
        projects={projects.data.map((p) => ({
          id: p.id,
          name: p.slug,
          telegram: channel(p.project_links.find((l) => l.kind === "telegram")?.url),
          notes: (Array.isArray(p.studio_sync) ? p.studio_sync[0] : p.studio_sync)?.metadata?.release?.notes,
        }))}
        canSend={process.env.VERCEL_ENV === "production" && !!process.env.TELEGRAM_BOT_TOKEN}
        installers={installers.data.map((a) => ({
          id: a.id,
          name: a.file_name || a.alt || a.object_path || a.id,
        }))}
      />
    </section>
  );
}
