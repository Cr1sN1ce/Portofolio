import { getFormText } from "@/app/admin/form-messages";
import { requireOwner } from "@/lib/supabase/owner";
import { readAlerts } from "../../manage";
import { Button } from "@/components/ui/button";
import Link from "next/link";
export default async function Alerts({ searchParams }: PageProps<"/admin/notifications">) {
  const tr = await getFormText();

  const db = await requireOwner(),
    q = await searchParams;
  let list = db.from("studio_alerts").select("*").order("created_at", { ascending: false }).limit(60);
  if (q.unread) list = list.eq("seen", false);
  const [{ data, error }, stats, projects, drafts] = await Promise.all([
    list,
    db.rpc("studio_stats"),
    db.from("projects").select("id,slug,project_translations(locale,title)").order("slug"),
    db.from("project_releases").select("id", { count: "exact", head: true }).eq("publication_status", "draft"),
  ]);
  const budget = Number(process.env.STORAGE_BUDGET_GIB);
  const missing = projects.data?.filter((p) =>
    ["ru", "en", "ro"].some((l) => !p.project_translations.some((t) => t.locale === l && t.title?.trim())),
  );

  return (
    <section className="admin-panel">
      <h1>{tr("m124")}</h1>
      <div className="actions">
        <Link href="/studio/notifications">{tr("m125")}</Link>
        <Link href="/studio/notifications?unread=1">{tr("m126")}</Link>
        <Link href="/studio#inbox">{tr("m127")}</Link>
        <form action={readAlerts}>
          <Button type="submit" name="mark" value="all">
            {tr("m128")}
          </Button>
        </form>
      </div>
      {(error || stats.error || projects.error || drafts.error) && <p role="alert">{tr("unavailable")}</p>}
      {!q.unread && (
        <section className="sheet grid gap-2">
          <h2>{tr("checksNow")}</h2>
          <Link href="/studio/releases">
            {tr("checkDraft")} · {drafts.count ?? "—"}
          </Link>
          <Link href="/studio/storage">
            {tr("checkUploads")} · {stats.data?.expired ?? "—"}
          </Link>
          {budget > 0 && stats.data?.bytes >= budget * 1073741824 * 0.9 && (
            <Link href="/studio/storage">{tr("checkLimit")}</Link>
          )}
          {missing?.map((p) => (
            <Link key={p.id} href={"/studio/projects/" + p.id}>
              {tr("checkLocales")} · {p.slug}
            </Link>
          ))}
        </section>
      )}
      {!error && !data?.length && <p>{tr("m129")}</p>}
      {data?.map((a) => (
        <article key={a.id} className="sheet actions">
          <time>{a.created_at.slice(0, 16)}</time>
          <Link href={a.topic === "draft" ? "/studio/projects/" + a.entity : "/studio/" + a.topic}>
            {a.topic === "draft" ? tr("m130") : a.topic === "github" ? tr("m131") : tr("m132")}
          </Link>
          {!a.seen && (
            <form action={readAlerts}>
              <Button type="submit" variant="outline" name="mark" value={a.id}>
                {tr("m23")}
              </Button>
            </form>
          )}
        </article>
      ))}
    </section>
  );
}
