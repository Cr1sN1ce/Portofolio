import {publicClient} from "@/lib/supabase/public";
import {Link} from "@/i18n/routing";
import {getTranslations} from "next-intl/server";
import {validLink} from "@/lib/studio-links";
export default async function News({params,searchParams}:PageProps<"/[locale]/updates">){
 const [{locale},q,t]=await Promise.all([params,searchParams,getTranslations()]);
 const client=publicClient();
 const {data}=client?await client.from("projects").select("slug,project_translations(title,locale),project_links(kind,url),studio_posts(title,body,publish_at),project_releases(version,channel,released_on,notes,release_assets(id))").eq("publication_status","published").order("slug"):{data:[]};
 const entries=(data||[]).flatMap(p=>{
 const name=p.project_translations.find(x=>x.locale===locale)?.title||p.project_translations[0]?.title||p.slug;
 const common={name,slug:p.slug,links:p.project_links};
 return [...p.studio_posts.map(x=>({...common,title:x.title,body:x.body,date:x.publish_at,track:"post",download:false})),...p.project_releases.map(x=>({...common,title:x.version,body:x.notes,date:x.released_on,track:x.channel,download:x.release_assets.length>0}))];
 }).filter(e=>(!q.project||e.slug===q.project)&&(!q.track||e.track===q.track)).sort((a,b)=>b.date.localeCompare(a.date));
 return <article className="container section detail"><h1 className="page-title">{t("studioNews")}</h1>
 <form className="actions"><select aria-label={t("projects")} name="project" defaultValue={String(q.project||"")}><option value="">{t("projects")}</option>{data?.map(p=><option key={p.slug}>{p.slug}</option>)}</select>
 <select aria-label={t("releases")} name="track" defaultValue={String(q.track||"")}><option value="">{t("studioAll")}</option>{["alpha","beta","rc","stable","post"].map(c=><option key={c} value={c}>{c==="post"?t("studioNews"):c.toUpperCase()}</option>)}</select><button className="site-button secondary">{t("studioApply")}</button></form>
 {!entries.length&&<p>{t("studioEmpty")}</p>}
 {entries.map((e,i)=><section key={i}><time>{e.date.slice(0,10)}</time><h2><Link href={"/projects/"+e.slug}>{e.name} · {e.title}</Link>{e.track!=="post"&&" · "+e.track.toUpperCase()}</h2><p className="prose-text">{e.body}</p><div className="actions">{e.download&&<Link className="site-button primary" href={"/projects/"+e.slug+"#downloads"}>{t("download")}</Link>}{e.links.filter(l=>["github","telegram"].includes(l.kind)&&validLink(l.kind,l.url)).map(l=><a className="site-button secondary" key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">{l.kind==="github"?"GitHub":"Telegram"}</a>)}</div></section>)}</article>
}
