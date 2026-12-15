import {postNews} from "../../studio-actions";
import {requireOwner} from "@/lib/supabase/owner";
import {Button} from "@/components/ui/button";
export default async function Updates({searchParams}:PageProps<"/admin/updates">){
 const db=await requireOwner();
 const [projects,posts,q]=await Promise.all([db.from("projects").select("id,slug").order("slug"),db.from("studio_posts").select("*").order("publish_at",{ascending:false}).limit(60),searchParams]);
 return <section className="admin-panel"><h1>Обновления</h1>{q.error&&<p role="alert">Не удалось сохранить. Проверьте дату в формате ISO UTC.</p>}
 {[null,...(posts.data||[])].map(p=><details className="sheet" key={p?.id||"new"} open={!p}><summary>{p?p.title+" · "+p.status:"Новая публикация"}</summary><form className="admin-form" action={postNews}>
 <input name="id" type="hidden" value={p?.id||""}/>
 <label className="field">Проект<select required name="project_id" defaultValue={p?.project_id}>{projects.data?.map(x=><option key={x.id} value={x.id}>{x.slug}</option>)}</select></label>
 <label className="field">Заголовок<input required name="title" maxLength={150} defaultValue={p?.title}/></label>
 <label className="field">Текст<textarea required name="body" maxLength={8000} defaultValue={p?.body}/></label>
 <label className="field">Дата UTC<input name="publish_at" required defaultValue={new Date(p?.publish_at||new Date()).toISOString()}/></label>
 <select aria-label="Видимость" name="status" defaultValue={p?.status}><option value="draft">Черновик</option><option value="published">Опубликовать по дате</option><option value="archived">Архив</option></select>
 <Button>Сохранить</Button></form></details>)}</section>
}
