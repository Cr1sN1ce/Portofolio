import { getFormText } from "@/app/admin/form-messages";
import { requireOwner } from "@/lib/supabase/owner";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { deleteMessage, updateMessageStatus } from "../content-actions";

export default async function Admin({ searchParams }: PageProps<"/admin">) {
  const tr = await getFormText();

  const inboxLabels = { new: tr("m0"), read: tr("m1"), archived: tr("m2") } as const;
  const client = await requireOwner();
  const query = await searchParams;
  const status = query.inbox === "archived" || query.inbox === "read" ? query.inbox : "new";
  const [projects, media, audit, inbox, stats] = await Promise.all([
    client.from("projects").select("id", { count: "exact", head: true }),
    client.from("media_assets").select("id", { count: "exact", head: true }),
    client
      .from("audit_events")
      .select("id,entity,operation,created_at")
      .order("created_at", { ascending: false })
      .limit(12),
    client
      .from("contact_messages")
      .select("id,name,email,body,received_at")
      .eq("status", status)
      .order("received_at", { ascending: false })
      .limit(50),
    client.rpc("studio_stats"),
  ]);
  if (projects.error || media.error || audit.error || inbox.error) throw new Error(tr("m3"));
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
      <h2 id="inbox">{tr("m19")}</h2>
      <nav className="actions" aria-label={tr("m20")}>
        {Object.entries(inboxLabels).map(([key, label]) => (
          <Link
            className="site-button secondary"
            aria-current={key === status ? "page" : undefined}
            key={key}
            href={`/studio?inbox=${key}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      {query.inboxError && <p role="alert">{tr("m21")}</p>}
      {!inbox.data.length && <p>{tr("m22")}</p>}
      {inbox.data.map((message) => (
        <details className="admin-editor-row" key={message.id}>
          <summary>
            {message.name} · {message.received_at.slice(0, 10)}
          </summary>
          <p>{message.email}</p>
          <p className="prose-text">{message.body}</p>
          <form className="actions" action={updateMessageStatus.bind(null, message.id)}>
            {status !== "read" && (
              <Button type="submit" name="status" value="read" variant="outline">
                {tr("m23")}
              </Button>
            )}
            {status !== "new" && (
              <Button type="submit" name="status" value="new" variant="outline">
                {tr("m24")}
              </Button>
            )}
            {status !== "archived" && (
              <Button type="submit" name="status" value="archived" variant="outline">
                {tr("m25")}
              </Button>
            )}
          </form>
          {status === "archived" && (
            <details>
              <summary>{tr("m26")}</summary>
              <form action={deleteMessage.bind(null, message.id)}>
                <input type="hidden" name="confirm" value="delete" />
                <Button type="submit" variant="destructive">
                  {tr("m27")}
                </Button>
              </form>
            </details>
          )}
        </details>
      ))}
    </section>
  );
}
