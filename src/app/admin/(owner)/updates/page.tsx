import { getFormText } from "@/app/admin/form-messages";
import { postNews } from "../../studio-actions";
import { requireOwner } from "@/lib/supabase/owner";
import { Button } from "@/components/ui/button";
export default async function Updates({ searchParams }: PageProps<"/admin/updates">) {
  const tr = await getFormText();

  const db = await requireOwner();
  const [projects, posts, q] = await Promise.all([
    db.from("projects").select("id,slug").order("slug"),
    db.from("studio_posts").select("*").order("publish_at", { ascending: false }).limit(60),
    searchParams,
  ]);
  return (
    <section className="admin-panel">
      <h1>{tr("m195")}</h1>
      {q.error && <p role="alert">{tr("m196")}</p>}
      {[null, ...(posts.data || [])].map((p) => (
        <details className="sheet" key={p?.id || "new"} open={!p}>
          <summary>{p ? p.title + " · " + p.status : tr("m197")}</summary>
          <form className="admin-form" action={postNews}>
            <input name="id" type="hidden" value={p?.id || ""} />
            <label className="field">
              {tr("m49")}
              <select required name="project_id" defaultValue={p?.project_id}>
                {projects.data?.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.slug}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              {tr("m198")}
              <input required name="title" maxLength={150} defaultValue={p?.title} />
            </label>
            <label className="field">
              {tr("m199")}
              <textarea required name="body" maxLength={8000} defaultValue={p?.body} />
            </label>
            <label className="field">
              {tr("m200")}
              <input
                name="publish_at"
                required
                defaultValue={new Date(p?.publish_at || new Date()).toISOString()}
              />
            </label>
            <select aria-label={tr("m201")} name="status" defaultValue={p?.status}>
              <option value="draft">{tr("m62")}</option>
              <option value="published">{tr("m202")}</option>
              <option value="archived">{tr("m2")}</option>
            </select>
            <Button type="submit">{tr("m74")}</Button>
          </form>
        </details>
      ))}
    </section>
  );
}
