import { getFormText } from "@/app/admin/form-messages";
import { syncGithub } from "../../studio-actions";
import { requireOwner } from "@/lib/supabase/owner";
import { repository } from "@/lib/studio-links";
import { Button } from "@/components/ui/button";
import Link from "next/link";
export default async function Github({ searchParams }: PageProps<"/admin/github">) {
  const tr = await getFormText();

  const db = await requireOwner();
  const [{ data }, q] = await Promise.all([
    db
      .from("projects")
      .select(
        "id,slug,project_links(kind,url),project_releases(version,released_on),studio_sync(metadata,checked_at)",
      )
      .order("slug"),
    searchParams,
  ]);
  return (
    <section className="admin-panel">
      <h1>GitHub</h1>
      <p>{tr("m78")}</p>
      {q.error && <p role="alert">{tr("m79")}</p>}
      {q.cached && <p>{tr("m80")}</p>}
      {data?.map((p) => {
        const repo = repository(p.project_links.find((l) => l.kind === "github")?.url);
        const snapshot = Array.isArray(p.studio_sync) ? p.studio_sync[0] : p.studio_sync;
        const m = snapshot?.metadata?.repo === repo ? snapshot?.metadata : null;
        return (
          <article key={p.id} className="sheet grid gap-2">
            <div className="actions">
              <Link href={"/studio/projects/" + p.id}>{p.slug} ↗</Link>
              {repo ? (
                <form action={syncGithub}>
                  <input type="hidden" name="id" value={p.id} />
                  <Button type="submit" variant="outline">
                    {tr("m81")} {repo}
                  </Button>
                </form>
              ) : (
                <span className="sub">{tr("m82")}</span>
              )}
            </div>
            {m && (
              <>
                <p>{m.info.description}</p>
                <code>
                  {m.info.language} · ★ {m.info.stars} {tr("m83")} {m.info.forks} · {m.info.updated} ·{" "}
                  {m.readme?.name}
                </code>
                <p>
                  GitHub {m.release?.version || "—"} {tr("m84")}{" "}
                  {p.project_releases.sort((a, b) => b.released_on.localeCompare(a.released_on))[0]?.version ||
                    "—"}
                </p>
                <details>
                  <summary>{tr("m85")}</summary>
                  <pre className="whitespace-pre-wrap">{m.release?.notes}</pre>
                </details>
              </>
            )}
          </article>
        );
      })}
    </section>
  );
}
