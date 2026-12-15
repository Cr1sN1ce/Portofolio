import { getFormText } from "@/app/admin/form-messages";
import { requireOwner } from "@/lib/supabase/owner";
import { MediaUpload } from "@/components/admin/media-upload";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { deleteCv, saveCv } from "../../cv-actions";

type Cv = {
  updated_at: string;
  id: string;
  title: string;
  document_type: string;
  locale: string;
  media_asset_id: string;
  publication_status: string;
  is_default: boolean;
  sort_order: number;
};

export default async function CvManager({ searchParams }: PageProps<"/admin/cv">) {
  const tr = await getFormText();

  const client = await requireOwner();
  const [query, files, documents, counts] = await Promise.all([
    searchParams,
    client
      .from("media_assets")
      .select("id,file_name,bytes,mime")
      .eq("kind", "document")
      .in("mime", ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"])
      .order("created_at", { ascending: false }),
    client
      .from("cv_documents")
      .select("id,updated_at,title,document_type,locale,media_asset_id,publication_status,is_default,sort_order")
      .order("sort_order")
      .overrideTypes<Cv[], { merge: false }>(),
    client.from("studio_counts").select("subject,hits").eq("kind", "cv").limit(1000),
  ]);
  if (files.error || documents.error)
    return (
      <section className="admin-panel">
        <h1>{tr("m56")}</h1>
        <p role="alert">{tr("m57")}</p>
      </section>
    );
  return (
    <section className="admin-panel">
      <h1>{tr("m56")}</h1>
      {query.saved && <p role="status">{tr("m58")}</p>}
      {query.error && <p role="alert">{tr("m59")}</p>}
      <details>
        <summary>{tr("m60")}</summary>
        <MediaUpload kind="document" cvOnly />
      </details>
      {[null, ...documents.data].map((cv) => (
        <details className="admin-editor-row" key={cv?.id ?? "new"}>
          <summary>
            {cv
              ? `${cv.title} · ${cv.locale.toUpperCase()} · ${cv.publication_status === "published" ? tr("m61") : tr("m62")}`
              : tr("m63")}
          </summary>
          <form className="admin-form" action={saveCv.bind(null, cv?.id ?? null)}>
            <label className="field">
              {tr("m64")}
              <Input name="title" maxLength={200} defaultValue={cv?.title} required />
            </label>
            <label className="field">
              {tr("m65")}
              <Input name="document_type" maxLength={80} defaultValue={cv?.document_type} required />
            </label>
            <label className="field">
              {tr("m66")}
              <select name="locale" defaultValue={cv?.locale ?? "ro"}>
                <option value="ro">RO</option>
                <option value="en">EN</option>
                <option value="ru">RU</option>
              </select>
            </label>
            <label className="field">
              {tr("m67")}
              <select name="media_asset_id" defaultValue={cv?.media_asset_id ?? ""} required>
                <option value="">{tr("m68")}</option>
                {files.data.map((file) => (
                  <option key={file.id} value={file.id}>
                    {file.file_name} · {(file.bytes / 1024).toFixed(0)} {tr("m69")}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              {tr("m70")}
              <select name="publication_status" defaultValue={cv?.publication_status ?? "draft"}>
                <option value="draft">{tr("m62")}</option>
                <option value="published">{tr("m71")}</option>
              </select>
            </label>
            <label className="field">
              {tr("m72")}
              <Input
                name="sort_order"
                type="number"
                min={0}
                max={100000}
                defaultValue={cv?.sort_order ?? 0}
                required
              />
            </label>
            <label className="inline-check">
              <input type="checkbox" name="is_default" defaultChecked={cv?.is_default} /> {tr("m73")}
            </label>
            <Button type="submit">{tr("m74")}</Button>
          </form>
          {cv && (
            <div className="actions">
              <small>
                {tr("m46")} ·{" "}
                {counts.error || counts.data?.length === 1000
                  ? "—"
                  : counts.data.filter((x) => x.subject === cv.id).reduce((n, x) => n + x.hits, 0)}
              </small>
              {files.data.find((f) => f.id === cv.media_asset_id)?.mime === "application/pdf" && (
                <a
                  target="_blank"
                  rel="noreferrer"
                  className="site-button secondary"
                  href={"/downloads/cv/" + cv.id + "?preview=1&inline=1"}
                >
                  {tr("showPdf")}
                </a>
              )}
              <time>{cv.updated_at.slice(0, 10)}</time>
              <a className="site-button secondary" href={`/downloads/cv/${cv.id}?preview=1`}>
                {tr("m75")}
              </a>
              <details>
                <summary>{tr("m76")}</summary>
                <form action={deleteCv.bind(null, cv.id)}>
                  <input type="hidden" name="confirm" value="delete" />
                  <Button type="submit" variant="destructive">
                    {tr("m77")}
                  </Button>
                </form>
              </details>
            </div>
          )}
        </details>
      ))}
    </section>
  );
}
