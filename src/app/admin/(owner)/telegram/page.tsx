import {announce} from "../../studio-actions";
import {requireOwner} from "@/lib/supabase/owner";
import {channel,releaseText,repository} from "@/lib/studio-links";
import {Button} from "@/components/ui/button";
export default async function Telegram({searchParams}:PageProps<"/admin/telegram">){
 const db=await requireOwner();
 const [{data},q]=await Promise.all([db.from("projects").select("slug,project_links(kind,url),project_releases(id,version,notes,channel,publication_status,studio_delivery(channel,status,updated_at))").eq("publication_status","published"),searchParams]);
 const enabled=process.env.VERCEL_ENV==="production"&&!!process.env.TELEGRAM_BOT_TOKEN;
 const rows=data?.flatMap(p=>p.project_releases.filter(r=>r.publication_status==="published").map(r=>({r,p})));
 return <section className="admin-panel"><h1>Telegram</h1>
 {!enabled&&<p className="sheet">Только предпросмотр. Отправка из тестового окружения отключена. В рабочем окружении нужен настроенный бот.</p>}{q.blocked&&<p role="alert">Отправка заблокирована. Проверьте статус, канал и историю отправок.</p>}
 {!rows?.length&&<p>Нет опубликованных релизов.</p>}{rows?.map(({p,r})=>{
 const chat=channel(p.project_links.find(l=>l.kind==="telegram")?.url);
 const last=r.studio_delivery.find(d=>d.channel===chat);
 return <details className="sheet" key={r.id}><summary>{p.slug} · {r.version} · {chat||"Канал проекта не указан"} · {last?.status||"Не отправлено"}</summary>
 <pre className="whitespace-pre-wrap">{releaseText(p.slug,r.version,r.channel,r.notes,repository(p.project_links.find(l=>l.kind==="github")?.url))}</pre>
 {chat&&enabled&&(!last||last.status==="failed")&&<form action={announce}><input type="hidden" name="release" value={r.id}/><input type="hidden" name="channel" value={chat}/><input type="hidden" name="retry" value={last?"yes":"no"}/><label><input type="checkbox" required name="confirmation" value="send"/> Подтверждаю публикацию в {chat}</label><Button>Отправить</Button></form>}
 {r.studio_delivery.map(d=><p key={d.channel}>{d.updated_at} · {d.channel} · {d.status}</p>)}</details>})}</section>
}
