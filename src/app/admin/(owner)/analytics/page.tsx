import { preferences } from "@/app/admin/preferences";
import { analyticsRange, ranking } from "@/lib/studio-metrics";
import { getFormText } from "@/app/admin/form-messages";
import { requireOwner } from "@/lib/supabase/owner";

export default async function Page({ searchParams }: PageProps<"/admin/analytics">) {
  const tr = await getFormText();

  const client = await requireOwner();
  const q = await searchParams;

  const pref = await preferences();
  const range = analyticsRange(q.from, q.to, q.days ?? (q.from ? undefined : pref.days));
  const projects = await client.from("projects").select("id,slug,project_releases(id,version)").order("slug");
  const project = projects.data?.find((p) => p.id === q.project);
  const labels: Record<string, string> = {
    view: tr("m43"),
    download: tr("m44"),
    release: tr("m45"),
    cv: tr("m46"),
    telegram: "Telegram",
    github: "GitHub",
    website: tr("m47"),
  };
  const all: { day: string; subject: string; hits: number; kind: string }[] = [];
  if (projects.error) return <p role="alert">{tr("unavailable")}</p>;
  for (let start = 0; ; start += 500) {
    let counts = client
      .from("studio_counts")
      .select("day,kind,hits,subject")
      .gte("day", range.since)
      .lte("day", range.end)
      .order("day")
      .order("kind")
      .order("subject");
    if (project) counts = counts.in("subject", [project.id, ...project.project_releases.map((r) => r.id)]);
    if (typeof q.kind === "string" && Object.hasOwn(labels, q.kind)) counts = counts.eq("kind", q.kind);
    const page = await counts.range(start, start + 499);
    if (page.error || start >= 100000) return <p role="alert">{tr("unavailable")}</p>;
    all.push(...page.data);
    if (page.data.length < 500) break;
  }
  const rows = all.filter((x) => x.day >= range.start),
    previous = all.filter((x) => x.day < range.start);
  const totals = new Map<string, number>(),
    names = new Map<string, string>();
  for (const p of projects.data) {
    names.set(p.id, p.slug);
    for (const r of p.project_releases) names.set(r.id, p.slug + " · " + r.version);
  }
  for (const x of rows) totals.set(x.day, (totals.get(x.day) || 0) + x.hits);
  const timeline = range.dates.map((day) => ({ day, count: totals.get(day) || 0 }));
  const peak = Math.max(...totals.values(), 1);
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
        <label>
          {tr("fromDate")}
          <input
            type="date"
            name="from"
            min={range.first}
            max={range.today}
            defaultValue={range.start}
            key={range.start}
          />
        </label>
        <label>
          {tr("toDate")}
          <input
            type="date"
            name="to"
            min={range.first}
            max={range.today}
            defaultValue={range.end}
            key={range.end}
          />
        </label>
        <button className="site-button secondary">{tr("m90")}</button>
        <button className="site-button secondary" name="days" value="all">
          {tr("allDays")}
        </button>
        {[7, 30, 90].map((d) => (
          <button
            className={d === range.dates.length ? "site-button primary" : "site-button secondary"}
            key={d}
            name="days"
            value={d}
          >
            {d} {tr("m53")}
          </button>
        ))}
      </form>
      {!all.length ? (
        <p className="sheet">{tr("m54")}</p>
      ) : (
        <>
          <p>{range.compare ? tr("period") : tr("noCompare")}</p>
          <div className="metrics">
            {Object.entries(labels).map(([k, l]) => (
              <div className="metric" key={k}>
                <span>{l}</span>
                <b>{rows.filter((x) => x.kind === k).reduce((n, x) => n + x.hits, 0)}</b>
                {range.compare && (
                  <small>
                    Δ{" "}
                    {rows.filter((x) => x.kind === k).reduce((n, x) => n + x.hits, 0) -
                      previous.filter((x) => x.kind === k).reduce((n, x) => n + x.hits, 0)}
                  </small>
                )}
              </div>
            ))}
          </div>
          <div className="sheet flex items-end h-52 gap-px">
            {timeline.map((x) => (
              <span
                className="flex-1 bg-foreground"
                key={x.day}
                title={x.day + " · " + x.count}
                style={{ height: (x.count / peak) * 100 + "%" }}
              />
            ))}
          </div>
          {(["view", "download"] as const).map((k) => (
            <section key={k}>
              <h2>{k === "view" ? tr("topProjects") : tr("topReleases")}</h2>
              <ol>
                {ranking(rows, k).map(([id, n]) => (
                  <li key={id}>
                    {names.get(id) ?? "—"} · {n}
                  </li>
                ))}
              </ol>
            </section>
          ))}{" "}
        </>
      )}
      <p className="sub">{tr("m55")}</p>
    </section>
  );
}
