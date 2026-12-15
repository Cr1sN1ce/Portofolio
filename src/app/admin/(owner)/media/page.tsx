import {UploadQueue} from "@/components/admin/queue";
import Image from "next/image";
import { requireOwner } from "@/lib/supabase/owner";
import { assetUrl } from "@/content/database";
import { assetHref } from "@/lib/urls";
import { MediaUpload } from "@/components/admin/media-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { registerExternalMedia, deleteMedia, cleanExpiredUploads } from "../../media-actions";

export default async function Media({searchParams}:PageProps<"/admin/media">) {
  const client=await requireOwner();
  const query=await searchParams;
  const term=typeof query.q==="string"?query.q.replace(/[^\p{L}\p{N}. -]/gu,"").slice(0,80):"";
  const page=Math.max(0,Math.floor(Number(query.page)||0));
  const kind=String(query.kind||"");
  let list=client.from("media_assets").select("id,kind,alt,url,object_path,bytes,file_name").order("created_at",{ascending:query.sort==="old"});
  if(term)list=list.or("file_name.ilike.%"+term+"%,alt.ilike.%"+term+"%");
  if(["image","video","installer","document"].includes(kind))list=list.eq("kind",kind);
  if(typeof query.asset==="string"&&/^[a-f0-9-]{36}$/.test(query.asset))list=list.eq("id",query.asset);
  const {data,error}=await list.range(page*20,page*20+19);
  if (error) throw new Error("Медиатека недоступна");
  const errors:Record<string,string>={used:"Файл используется или недоступен.","legacy-cleanup":"Запись удалена. Объект Supabase требует ручной очистки.",cleanup:"Очистка не завершена. Повторите её через кнопку очистки.",url:"Проверьте URL и тип медиа."};
  return <section className="admin-panel"><h1>Медиатека</h1>
    {typeof query.error === "string" && <p role="alert">{errors[query.error] ?? "Операция не выполнена."}</p>}
    {query.saved && <p role="status">Ссылка добавлена.</p>}
    <div id="upload"><UploadQueue/><details><summary>Один файл с описанием</summary><MediaUpload /></details></div>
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
    <form className="actions"><Input name="q" placeholder="Имя файла" defaultValue={term}/><select name="kind" defaultValue={kind}><option value="">Все типы</option>{["image","video","installer","document"].map((k,i)=><option key={k} value={k}>{["Фото","Видео","Установщики","Документы"][i]}</option>)}</select><select name="sort" defaultValue={String(query.sort)}><option value="new">Сначала новые</option><option value="old">Сначала старые</option></select><Button>Найти</Button>{page>0&&<Button name="page" value={page-1}>Назад</Button>}{data.length===20&&<Button name="page" value={page+1}>Далее</Button>}</form>
    {!data.length&&<p>Нет файлов</p>}<div className="table-scroll"><table className="admin-table"><thead><tr><th scope="col">Файл</th><th scope="col">Тип</th><th scope="col">Действия</th></tr></thead><tbody>
      {data.map(asset => {
        const href = assetHref(assetUrl(asset), true);
        const name = asset.file_name || asset.alt || asset.object_path || asset.url;
        const download = asset.object_path && href ? href + "&download=1" : href;
        return <tr key={asset.id}><td>{href&&asset.kind==="image"&&<Image unoptimized width={120} height={78} src={href} alt={asset.alt||""} className="object-contain max-h-24"/>}{href&&asset.kind==="video"&&<video controls playsInline preload="none" width={195} src={href}/>}{name}{asset.bytes && <small> · {(asset.bytes / 1024 ** 2).toFixed(2)} МБ</small>}</td>
          <td>{asset.kind}</td><td>
            {download && <a href={download} target="_blank" rel="noreferrer">Скачать</a>}
            {asset.object_path && <details><summary>Заменить</summary><MediaUpload kind={asset.kind} replacement={asset.id} /></details>}
            <details><summary>Удалить</summary><form action={deleteMedia.bind(null, asset.id)}><Button variant="destructive" type="submit">Подтвердить</Button></form></details>
          </td></tr>;
      })}
    </tbody></table></div>
  </section>;
}
