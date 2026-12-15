import { requireOwner } from "@/lib/supabase/owner";
import { MediaUpload } from "@/components/admin/media-upload";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { deleteCv, saveCv } from "../../cv-actions";

type Cv = {updated_at:string; id:string; title:string; document_type:string; locale:string; media_asset_id:string; publication_status:string; is_default:boolean; sort_order:number };

export default async function CvManager({searchParams}: PageProps<"/admin/cv">) {
  const client = await requireOwner();
  const [query, files, documents] = await Promise.all([
    searchParams,
    client.from("media_assets").select("id,file_name,bytes").eq("kind","document").in("mime", ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]).order("created_at",{ascending:false}),
    client.from("cv_documents").select("id,updated_at,title,document_type,locale,media_asset_id,publication_status,is_default,sort_order").order("sort_order").overrideTypes<Cv[], {merge:false}>(),
  ]);
  if (files.error || documents.error) return <section className="admin-panel"><h1>Резюме</h1><p role="alert">Резюме недоступны. Проверьте настройки базы и миграции версии 2.1.0.</p></section>;
  return <section className="admin-panel">
    <h1>Резюме</h1>
    {query.saved && <p role="status">Изменения сохранены.</p>}
    {query.error && <p role="alert">Изменения не сохранены. Проверьте поля и наличие другого основного CV для этого языка.</p>}
    <details><summary>Загрузить PDF или DOCX</summary><MediaUpload kind="document" cvOnly /></details>
    {[null,...documents.data].map(cv => <details className="admin-editor-row" key={cv?.id ?? "new"}>
      <summary>{cv ? `${cv.title} · ${cv.locale.toUpperCase()} · ${cv.publication_status === "published" ? "Опубликовано" : "Черновик"}` : "Создать резюме"}</summary>
      <form className="admin-form" action={saveCv.bind(null,cv?.id ?? null)}>
        <label className="field">Название<Input name="title" maxLength={200} defaultValue={cv?.title} required /></label>
        <label className="field">Тип резюме<Input name="document_type" maxLength={80} defaultValue={cv?.document_type} required /></label>
        <label className="field">Язык<select name="locale" defaultValue={cv?.locale ?? "ro"}><option value="ro">RO</option><option value="en">EN</option><option value="ru">RU</option></select></label>
        <label className="field">Файл<select name="media_asset_id" defaultValue={cv?.media_asset_id ?? ""} required>
          <option value="">Выберите файл</option>
          {files.data.map(file => <option key={file.id} value={file.id}>{file.file_name} · {(file.bytes/1024).toFixed(0)} КиБ</option>)}
        </select></label>
        <label className="field">Статус<select name="publication_status" defaultValue={cv?.publication_status ?? "draft"}><option value="draft">Черновик</option><option value="published">Опубликовать</option></select></label>
        <label className="field">Порядок<Input name="sort_order" type="number" min={0} max={100000} defaultValue={cv?.sort_order ?? 0} required /></label>
        <label className="inline-check"><input type="checkbox" name="is_default" defaultChecked={cv?.is_default} /> Основное опубликованное резюме на этом языке</label>
        <Button type="submit">Сохранить</Button>
      </form>
      {cv && <div className="actions">
        <time>{cv.updated_at.slice(0,10)}</time><a className="site-button secondary" href={`/downloads/cv/${cv.id}?preview=1`}>Скачать для предпросмотра</a>
        <details><summary>Удалить запись</summary><form action={deleteCv.bind(null,cv.id)}><input type="hidden" name="confirm" value="delete" /><Button type="submit" variant="destructive">Подтвердить</Button></form></details>
      </div>}
    </details>)}
  </section>;
}
