import { changes } from "@/lib/studio-metrics";
import { getFormText } from "@/app/admin/form-messages";
import { requireOwner } from "@/lib/supabase/owner";
import { projectInput } from "@/lib/admin-schema";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProjectEditor } from "@/components/admin/project-editor";
import { projectEditorData } from "@/lib/admin-project";

export default async function EditProject({ params, searchParams }: PageProps<"/admin/projects/[id]">) {
  const tr = await getFormText();

  const [{ id }, query] = await Promise.all([params, searchParams]);
  const data = await projectEditorData(id);
  if (!data) notFound();
  const current = data.initial;
  const client = await requireOwner();
  const versions = await client
    .from("studio_versions")
    .select("id,created_at")
    .eq("project_id", id)
    .order("id", { ascending: false })
    .limit(30);
  if (typeof query.version === "string" && /^\d{1,18}$/.test(query.version)) {
    const row = await client
      .from("studio_versions")
      .select("content")
      .eq("project_id", id)
      .eq("id", query.version)
      .maybeSingle();
    const prev = projectInput.safeParse(row.data?.content);
    if (!prev.success) notFound();
    data.initial = { ...prev.data, publication_status: "draft" };
  }
  const issues = typeof query.gallery === "string" ? query.gallery.split(",") : [];
  return (
    <section className="admin-panel">
      <h1>{data.initial.translations[0]?.title ?? data.initial.slug}</h1>
      {query.saved && <p role="status">{tr("m58")}</p>}
      {issues.includes("used") && <p role="alert">{tr("m203")}</p>}
      {issues.includes("delete") && <p role="alert">{tr("m204")}</p>}
      {(issues.includes("cleanup") || issues.includes("legacy-cleanup")) && <p role="alert">{tr("m205")}</p>}
      {query.conflict && <p role="alert">{tr("m206")}</p>}
      {!!versions.data?.length && (
        <details>
          <summary>
            {tr("m207")} {versions.data.length}
          </summary>
          <p>{tr("m208")}</p>
          {versions.data.map((r) => (
            <Link className="block underline" key={r.id} href={"/studio/projects/" + id + "?version=" + r.id}>
              {r.created_at.slice(0, 19)}
            </Link>
          ))}
        </details>
      )}
      {query.version && <p role="alert">{tr("m209")}</p>}
      {query.version && (
        <section className="sheet">
          {data.initial.media.some((x) => !data.assets.some((a) => a.id === x.id)) && (
            <p role="alert">{tr("missingFiles")}</p>
          )}
          <table className="admin-table" style={{ tableLayout: "fixed", overflowWrap: "anywhere" }}>
            <thead>
              <tr>
                <th>Δ</th>
                <th>{tr("currentField")}</th>
                <th>{tr("oldField")}</th>
              </tr>
            </thead>
            <tbody>
              {changes(current, data.initial).map((c) => (
                <tr key={c.path}>
                  <th>{c.path}</th>
                  <td>{c.before}</td>
                  <td>{c.after}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Link className="site-button secondary" href={"/studio/projects/" + id}>
            {tr("m39")}
          </Link>
        </section>
      )}
      <ProjectEditor
        startTab={query.tab === "7" ? 7 : 0}
        key={data.expected + ":" + query.version}
        id={id}
        {...data}
      />
    </section>
  );
}
