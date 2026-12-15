import { getFormText } from "@/app/admin/form-messages";
import { requireOwner } from "@/lib/supabase/owner";
import Link from "next/link";

import { preferences } from "../../preferences";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
const format = (locale: string) => (d: string) =>
  new Date(d).toLocaleString(locale, { timeZone: "Europe/Chisinau" });
export default async function Page({ searchParams }: PageProps<"/admin/activity">) {
  const tr = await getFormText();

  const date = format((await preferences()).locale);
  const client = await requireOwner();
  const q = await searchParams;
  const offset = Math.min(100000, Math.max(0, Math.floor(Number(q.start) || 0)));
  const term = typeof q.q === "string" ? q.q.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 64) : "";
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

  let query = client.from("audit_events").select("id,entity,operation,created_at,record");
  if (term) query = query.or("entity.ilike.*" + term + "*,operation.ilike.*" + term + "*");
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order("id")
    .range(offset, offset + 24);
  return (
    <section className="admin-panel">
      <h1>{tr("m41")}</h1>
      <form className="actions">
        <Input
          aria-label={tr("auditQuery")}
          placeholder={tr("auditQuery")}
          name="q"
          defaultValue={term}
          maxLength={64}
        />
        <Button type="submit">{tr("auditFind")}</Button>
        <Link href="/studio/activity">{tr("auditClear")}</Link>
      </form>
      {error && <p role="alert">{tr("unavailable")}</p>}
      <ul className="feed sheet">
        {data?.map((x) => (
          <li key={x.id}>
            <b>{x.entity}</b> {x.operation}{" "}
            <small>
              {[x.record?.id ?? x.record?.project_id ?? x.record?.release_id, x.record?.locale]
                .filter((v) => typeof v === "string")
                .join(" · ")}
            </small>
            <time>{date(x.created_at)}</time>
          </li>
        ))}
        {!error && !data?.length && tr("m42")}
      </ul>
      {pages(data?.length)}
    </section>
  );
}
