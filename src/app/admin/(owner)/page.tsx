import { getFormText } from "@/app/admin/form-messages";
import { requireOwner } from "@/lib/supabase/owner";

import Link from "next/link";
import { ProjectFeedbackInbox } from "@/components/admin/project-feedback-inbox";

export default async function Admin({ searchParams }: PageProps<"/admin">) {
  const tr = await getFormText();
  const client = await requireOwner();
  const query = await searchParams;
  const [projects, media, audit, stats] = await Promise.all([
    client.from("projects").select("id", { count: "exact", head: true }),
    client.from("media_assets").select("id", { count: "exact", head: true }),
    client
      .from("audit_events")
      .select("id,entity,operation,created_at")
      .order("created_at", { ascending: false })
      .limit(12),
    client.rpc("studio_stats"),
  ]);
  if (projects.error || media.error || audit.error) throw new Error(tr("m3"));
  return (
    <section className="admin-panel">
      <h1>{tr("m4")}</h1>
      <div className="actions">
        {[
          ["projects/new", tr("m5")],
          ["releases", tr("m6")],
          ["media", tr("m7")],
          ["cv", tr("m8")],
          ["updates", tr("m9")],
          ["links", tr("m10")],
        ].map(([href, label]) => (
          <Link className="site-button secondary" key={href} href={"/studio/" + href}>
            {label}
          </Link>
        ))}
      </div>
      <div className="metrics">
        {[
          [tr("m11"), projects.count],
          [tr("m12"), stats.data?.published],
          [tr("m13"), stats.data?.draft],
          [tr("m2"), stats.data?.archived],
          [tr("m14"), stats.data?.releases],
          [tr("m15"), media.count],
          [tr("m16"), stats.data ? (stats.data.bytes / 1048576).toFixed(1) : null],
          [tr("m17"), stats.data?.pending],
        ].map(([name, n]) => (
          <div className="metric" key={name}>
            <span>{name}</span>
            <b>{n ?? "—"}</b>
          </div>
        ))}
      </div>
      <h2>{tr("m18")}</h2>
      <ul className="feed sheet">
        {audit.data.map((row) => (
          <li key={row.id}>
            <time dateTime={row.created_at}>
              {new Intl.DateTimeFormat("ru", {
                dateStyle: "short",
                timeStyle: "short",
                timeZone: "Europe/Chisinau",
              }).format(new Date(row.created_at))}
            </time>
            <b>{row.entity}</b>
            <span className="sub">{row.operation}</span>
          </li>
        ))}
      </ul>
      <ProjectFeedbackInbox owner={client} query={query} />
    </section>
  );
}
