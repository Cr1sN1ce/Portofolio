import { requireOwner } from "@/lib/supabase/owner";
import { assetUrl } from "@/content/database";
import { assetHref } from "@/lib/urls";
import { MediaUpload } from "@/components/admin/media-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { registerExternalMedia, deleteMedia, cleanExpiredUploads } from "../../media-actions";

export default async function Media({searchParams}:PageProps<"/admin/media">) {
  const client=await requireOwner();
  const [{data,error},query]=await Promise.all([client.from("media_assets").select("id,kind,alt,url,object_path,bytes").order("created_at",{ascending:false}),searchParams]);
  if (error) throw new Error("Медиатека недоступна");
  const errors:Record<string,string>={used:"Файл используется или недоступен.",cleanup:"Запись удалена. Файл в Storage требует ручной очистки.",url:"Проверьте URL и тип медиа."};
  return <section className="admin-panel"><h1>Медиатека</h1>
    {typeof query.error === "string" && <p role="alert">{errors[query.error] ?? "Операция не выполнена."}</p>}
    {query.saved && <p role="status">Ссылка добавлена.</p>}
    <MediaUpload />
    {query.cleaned && <p role="status">Истёкшие загрузки очищены.</p>}
    <form action={cleanExpiredUploads}><Button type="submit" variant="outline">Очистить истёкшие загрузки</Button></form>
    <h2>Добавить внешние медиа</h2>
    <form className="admin-grid" action={registerExternalMedia}>
      <label className="field">Тип<select name="kind"><option value="image">Фото</option><option value="video">Видео</option></select></label>
      <label className="field">URL<Input name="url" type="url" required /></label>
      <label className="field">Альтернативный текст<Input name="alt" maxLength={200} /></label>
      <label className="field">URL постера<Input name="poster" type="url" /></label>
      <Button type="submit">Добавить ссылку</Button>
    </form>
    <div className="table-scroll"><table className="admin-table"><thead><tr><th scope="col">Файл</th><th scope="col">Тип</th><th scope="col">Действия</th></tr></thead><tbody>
      {data.map(asset=><tr key={asset.id}><td>{asset.kind === "document" ? (asset.alt || asset.object_path) : <a href={assetHref(assetUrl(asset),true)} target="_blank" rel="noreferrer">{asset.alt || asset.object_path || asset.url}</a>}</td><td>{asset.kind}</td><td><details><summary>Удалить</summary><form action={deleteMedia.bind(null,asset.id)}><Button variant="destructive" type="submit">Подтвердить</Button></form></details></td></tr>)}
    </tbody></table></div>
  </section>;
}
