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
  const { data } = await list;
  return (
    <section className="admin-panel">
      <h1>{tr("m124")}</h1>
      <div className="actions">
        <Link href="/studio/notifications">{tr("m125")}</Link>
        <Link href="/studio/notifications?unread=1">{tr("m126")}</Link>
        <Link href="/studio#inbox">{tr("m127")}</Link>
        <form action={readAlerts}>
          <Button name="mark" value="all">
            {tr("m128")}
          </Button>
        </form>
      </div>
      {!data?.length && <p>{tr("m129")}</p>}
      {data?.map((a) => (
        <article key={a.id} className="sheet actions">
          <time>{a.created_at.slice(0, 16)}</time>
          <Link href={a.topic === "draft" ? "/studio/projects/" + a.entity : "/studio/" + a.topic}>
            {a.topic === "draft" ? tr("m130") : a.topic === "github" ? tr("m131") : tr("m132")}
          </Link>
          {!a.seen && (
            <form action={readAlerts}>
              <Button variant="outline" name="mark" value={a.id}>
                {tr("m23")}
              </Button>
            </form>
          )}
        </article>
      ))}
    </section>
  );
}
