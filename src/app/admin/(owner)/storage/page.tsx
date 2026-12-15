import { getFormText } from "@/app/admin/form-messages";
import { requireOwner } from "@/lib/supabase/owner";
import Link from "next/link";
import { Button } from "@/components/ui/button";

import { cleanExpiredUploads } from "../../media-actions";

export default async function Page({ searchParams }: PageProps<"/admin/storage">) {
  const tr = await getFormText();

  const client = await requireOwner();
  const q = await searchParams;
  const offset = Math.min(100000, Math.max(0, Math.floor(Number(q.start) || 0)));
  const term = typeof q.q === "string" ? q.q.replace(/[^\p{L}\p{N}. -]/gu, "").slice(0, 80) : "";
  const pages = (count?: number) => (
    <div className="actions">
      {offset > 0 && (
        <Link
          className="site-button secondary"
          href={"?q=" + encodeURIComponent(term) + "&start=" + Math.max(0, offset - 25)}
        >
          {tr("m39")}
        </Link>
      )}
      {count === 25 && (
        <Link
          className="site-button secondary"
          href={"?q=" + encodeURIComponent(term) + "&start=" + (offset + 25)}
        >
          {tr("m40")}
        </Link>
      )}
    </div>
  );
  const filter = (
    <form className="actions">
      <input placeholder={tr("m89")} name="q" aria-label={tr("m89")} defaultValue={term} />
      <button>{tr("m90")}</button>
    </form>
  );
  const [{ data }, stats] = await Promise.all([
    client
      .from("media_assets")
      .select(
        "id,file_name,bytes,kind,sha256,created_at,project_media(projects(slug)),release_assets(project_releases(version)),cv_documents(title),site_settings(key)",
      )
      .eq("provider", "cloudflare_r2")
      .ilike("file_name", "%" + term + "%")
      .order("created_at", { ascending: false })
      .range(offset, offset + 24),
    client.rpc("studio_stats"),
  ]);
  const s = stats.data;
  return (
    <section className="admin-panel">
      <h1>{tr("m177")}</h1>
      <p>
        {tr("m178")}{" "}
        {s
          ? (s.bytes / 1048576).toFixed(2) +
            (" " + tr("m179") + " ") +
            s.files +
            (" " + tr("m180") + " ") +
            s.pending
          : tr("m181")}
      </p>
      {filter}
      <div className="table-scroll">
        <table className="admin-table">
          <thead>
            <tr>
              {[tr("m67"), tr("m182"), tr("m183"), "SHA-256", tr("m184")].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data?.map((f) => (
              <tr key={f.id}>
                <td>
                  <Link href={"/studio/media?asset=" + f.id}>{f.file_name}</Link>
                  <p className="sub">{f.kind}</p>
                </td>
                <td>{(f.bytes / 1048576).toFixed(2)}</td>
                <td>
                  {[
                    ...f.project_media.map((x) => (x.projects as unknown as { slug: string } | null)?.slug),
                    ...f.release_assets.map(
                      (x) => (x.project_releases as unknown as { version: string } | null)?.version,
                    ),
                    ...f.cv_documents.map((x) => x.title),
                    ...f.site_settings.map((x) => x.key),
                  ].join(", ") || tr("m185")}
                </td>
                <td>{f.sha256?.slice(0, 12) ?? "—"}</td>
                <td>{f.created_at.slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages(data?.length)}
      <details>
        <summary>
          {tr("m186")}
          {s?.expired ?? "—"})
        </summary>
        <form action={cleanExpiredUploads}>
          <Button type="submit" disabled={!s?.expired}>
            {tr("m187")}
          </Button>
        </form>
      </details>
    </section>
  );
}
