import {syncGithub} from "../../studio-actions";
import {requireOwner} from "@/lib/supabase/owner";
import {repository} from "@/lib/studio-links";
import {Button} from "@/components/ui/button";
import Link from "next/link";
export default async function Github({searchParams}:PageProps<"/admin/github">){
 const db=await requireOwner();
 const [{data},q]=await Promise.all([db.from("projects").select("id,slug,project_links(kind,url),project_releases(version,released_on),studio_sync(metadata,checked_at)").order("slug"),searchParams]);
 return <section className="admin-panel"><h1>GitHub</h1><p>Синхронизация открытых репозиториев по запросу. Описания и релизы сайта не перезаписываются.</p>{q.error&&<p role="alert">Проверьте доступность репозитория и лимит GitHub API.</p>}{q.cached&&<p>Данные обновлены менее минуты назад.</p>}
 {data?.map(p=>{const repo=repository(p.project_links.find(l=>l.kind==="github")?.url);
 const snapshot=Array.isArray(p.studio_sync)?p.studio_sync[0]:p.studio_sync;
 const m=snapshot?.metadata?.repo===repo?snapshot?.metadata:null;
 return <article key={p.id} className="sheet grid gap-2"><div className="actions"><Link href={"/studio/projects/"+p.id}>{p.slug} ↗</Link>{repo?<form action={syncGithub}><input type="hidden" name="id" value={p.id}/><Button variant="outline">Обновить {repo}</Button></form>:<span className="sub">Укажите репозиторий в ссылках проекта</span>}</div>
 {m&&<><p>{m.info.description}</p><code>{m.info.language} · ★ {m.info.stars} · Форки {m.info.forks} · {m.info.updated} · {m.readme?.name}</code><p>GitHub {m.release?.version||"—"} / Сайт {p.project_releases.sort((a,b)=>b.released_on.localeCompare(a.released_on))[0]?.version||"—"}</p><details><summary>Изменения</summary><pre className="whitespace-pre-wrap">{m.release?.notes}</pre></details></>}</article>})}</section>
}
