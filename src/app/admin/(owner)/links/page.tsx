import { getFormText } from "@/app/admin/form-messages";
import { requireOwner } from "@/lib/supabase/owner";
import { LinksEditor } from "@/components/admin/links-editor";
import { parsePlacements } from "@/lib/placements";
import Link from "next/link";
export default async function Links() {
  const tr = await getFormText();

  const db = await requireOwner();
  const { data, error } = await db.from("studio_links").select("*").order("position");
  const rows = parsePlacements(data);
  if (error || rows.length !== data?.length) throw Error(tr("m86"));
  return (
    <section className="admin-panel">
      <h1>{tr("m10")}</h1>
      <p>
        {tr("m87")}{" "}
        <Link className="underline" href="/studio/settings">
          {tr("m88")}
        </Link>
        .
      </p>
      <LinksEditor initial={rows} />
    </section>
  );
}
