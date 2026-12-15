import "server-only";
import { ListObjectsV2Command, ListMultipartUploadsCommand } from "@aws-sdk/client-s3";
import { r2 } from "@/lib/r2";
import { requireOwner } from "@/lib/supabase/owner";

export async function readInventory() {
  const client = await requireOwner();
  const page = (offset: number) =>
    client
      .from("media_assets")
      .select(
        "id,file_name,object_path,kind,bytes,sha256,created_at,project_media(projects(slug)),release_assets(project_releases(version,projects(slug))),cv_documents(title),site_settings(key)",
      )
      .eq("provider", "cloudflare_r2")
      .order("id")
      .range(offset, offset + 499)
      .overrideTypes<
        {
          id: string;
          file_name: string;
          object_path: string;
          kind: string;
          bytes: number;
          sha256: string | null;
          created_at: string;
          project_media: { projects: { slug: string } | null }[];
          release_assets: { project_releases: { version: string; projects: { slug: string } | null } | null }[];
          cv_documents: { title: string }[];
          site_settings: { key: string }[];
        }[],
        { merge: false }
      >();
  const rows: NonNullable<Awaited<ReturnType<typeof page>>["data"]> = [];
  for (let i = 0; ; i += 500) {
    const result = await page(i);
    if (result.error || i >= 20000) return null;
    rows.push(...result.data);
    if (result.data.length < 500) break;
  }
  return rows.map((f) => {
    const projects = Array.from(
      new Set(
        [
          ...f.project_media.map((x) => x.projects?.slug),
          ...f.release_assets.map((x) => x.project_releases?.projects?.slug),
        ].filter((s): s is string => !!s),
      ),
    );
    return {
      ...f,
      projects,
      refs: [
        ...projects,
        ...f.release_assets.map((x) => x.project_releases?.version),
        ...f.cv_documents.map((x) => x.title),
        ...f.site_settings.map((x) => x.key),
      ].filter(Boolean),
    };
  });
}

export async function inspectBucket() {
  await requireOwner();
  try {
    const { client, bucket } = r2(),
      objects = new Map<string, number>(),
      signal = AbortSignal.timeout(12000);
    let token: string | undefined;
    for (let i = 0; i < 20; i++) {
      const list = await client.send(new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token }), {
        abortSignal: signal,
      });
      for (const o of list.Contents ?? []) if (o.Key) objects.set(o.Key, o.Size ?? 0);
      if (!list.IsTruncated) break;
      if (!list.NextContinuationToken || i === 19) return null;
      token = list.NextContinuationToken;
    }
    const pending = await client.send(new ListMultipartUploadsCommand({ Bucket: bucket }), {
      abortSignal: signal,
    });
    if (pending.IsTruncated) return null;
    return { objects, pending: (pending.Uploads ?? []).map((x) => x.Key).filter(Boolean) };
  } catch {
    return null;
  }
}
