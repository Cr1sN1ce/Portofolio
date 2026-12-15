import { getFormText } from "@/app/admin/form-messages";
import { requireOwner } from "@/lib/supabase/owner";

export default async function Page({ searchParams }: PageProps<"/admin/analytics">) {
  const tr = await getFormText();

  const client = await requireOwner();
  const q = await searchParams;

  const days = [7, 30, 90, 365].includes(Number(q.days)) ? Number(q.days) : 30;
  const since = new Date(new Date().getTime() - (days - 1) * 86400000).toISOString().slice(0, 10);
  const projects = await client.from("projects").select("id,slug,project_releases(id,version)").order("slug");
  const project = projects.data?.find((p) => p.id === q.project);
  let counts = client
    .from("studio_counts")
    .select("day,kind,hits,subject")
    .gte("day", since)
    .order("day", { ascending: false });
  if (project) counts = counts.in("subject", [project.id, ...project.project_releases.map((r) => r.id)]);
  if (typeof q.kind === "string" && q.kind) counts = counts.eq("kind", q.kind);
  const { data } = await counts;
  const rows = data || [],
    labels: Record<string, string> = {
      view: tr("m43"),
      download: tr("m44"),
      release: tr("m45"),
      cv: tr("m46"),
      telegram: "Telegram",
      github: "GitHub",
      website: tr("m47"),
    };
  const timeline = Array.from({ length: days }, (_, i) =>
    new Date(new Date().getTime() - (days - 1 - i) * 86400000).toISOString().slice(0, 10),
  ).map((day) => ({ day, count: rows.filter((x) => x.day === day).reduce((n, x) => n + x.hits, 0) }));
  return (
    <section className="admin-panel">
      <h1>{tr("m48")}</h1>
      <form className="actions">
        <select name="project" aria-label={tr("m49")} defaultValue={project?.id || ""}>
          <option value="">{tr("m50")}</option>
          {projects.data?.map((p) => (
            <option value={p.id} key={p.id}>
              {p.slug}
            </option>
          ))}
        </select>
        <select name="kind" aria-label={tr("m51")} defaultValue={String(q.kind || "")}>
          <option value="">{tr("m52")}</option>
          {Object.entries(labels).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        {[7, 30, 90, 365].map((d) => (
          <button
            className={d === days ? "site-button primary" : "site-button secondary"}
            key={d}
            name="days"
            value={d}
          >
            {d} {tr("m53")}
          </button>
        ))}
      </form>
      {!rows.length ? (
        <p className="sheet">{tr("m54")}</p>
      ) : (
        <>
          <div className="metrics">
            {Object.entries(labels).map(([k, l]) => (
              <div className="metric" key={k}>
                <span>{l}</span>
                <b>{rows.filter((x) => x.kind === k).reduce((n, x) => n + x.hits, 0)}</b>
              </div>
            ))}
          </div>
          <div className="sheet flex items-end h-52 gap-px">
            {timeline.map((x) => (
              <span
                className="flex-1 bg-foreground"
                key={x.day}
                title={x.day + " · " + x.count}
                style={{ height: (x.count / Math.max(...timeline.map((x) => x.count), 1)) * 100 + "%" }}
              />
            ))}
          </div>
        </>
      )}
      <p className="sub">{tr("m55")}</p>
    </section>
  );
}
