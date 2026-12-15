import { getFormText } from "@/app/admin/form-messages";
import { requireOwner } from "@/lib/supabase/owner";
import Link from "next/link";

const date = (d: string) => new Date(d).toLocaleString("ru", { timeZone: "Europe/Chisinau" });
export default async function Page({ searchParams }: PageProps<"/admin/activity">) {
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

  const { data } = await client
    .from("audit_events")
    .select("id,entity,operation,created_at")
    .order("created_at", { ascending: false })
    .range(offset, offset + 24);
  return (
    <section className="admin-panel">
      <h1>{tr("m41")}</h1>
      <ul className="feed sheet">
        {data?.map((x) => (
          <li key={x.id}>
            <b>{x.entity}</b> {x.operation}
            <time>{date(x.created_at)}</time>
          </li>
        ))}
        {!data?.length && tr("m42")}
      </ul>
      {pages(data?.length)}
    </section>
  );
}
