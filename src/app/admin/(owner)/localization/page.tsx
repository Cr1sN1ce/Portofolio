import { getFormText } from "@/app/admin/form-messages";
import { requireOwner } from "@/lib/supabase/owner";
import Link from "next/link";

export default async function Page({ searchParams }: PageProps<"/admin/localization">) {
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
  const filter = (
    <form className="actions">
      <input placeholder={tr("m89")} name="q" aria-label={tr("m89")} defaultValue={term} />
      <button>{tr("m90")}</button>
    </form>
  );
  const { data } = await client
    .from("projects")
    .select("id,slug,project_translations(locale,title,summary,description)")
    .order("slug")
    .ilike("slug", "%" + term + "%")
    .range(offset, offset + 24);
  return (
    <section className="admin-panel">
      <h1>{tr("m91")}</h1>
      {filter}
      {data?.map((p) => (
        <article key={p.id} className="sheet">
          <Link className="underline" href={"/studio/projects/" + p.id + "?tab=7"}>
            {p.slug} ↗
          </Link>
          <div className="admin-grid">
            {["ro", "ru", "en"].map((l) => {
              const row = p.project_translations.find((t) => t.locale === l);
              return (
                <div key={l} className="self-start">
                  <b>
                    {l.toUpperCase()} · {row?.title && row.summary && row.description ? tr("m92") : tr("m93")}
                  </b>
                  <p>{row?.title}</p>
                  <p className="sub">{row?.summary}</p>
                </div>
              );
            })}
          </div>
        </article>
      ))}
      {pages(data?.length)}
    </section>
  );
}
