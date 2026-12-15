import {requireOwner} from "@/lib/supabase/owner";
import {projectInput} from "@/lib/admin-schema";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProjectEditor } from "@/components/admin/project-editor";
import { projectEditorData } from "@/lib/admin-project";

export default async function EditProject({params,searchParams}:PageProps<"/admin/projects/[id]">) {
  const [{id},query] = await Promise.all([params,searchParams]);
  const data = await projectEditorData(id);
  if (!data) notFound();
  const client=await requireOwner();
  const versions=await client.from("studio_versions").select("id,created_at").eq("project_id",id).order("id",{ascending:false}).limit(30);
  if(typeof query.version==="string" && /^\d{1,18}$/.test(query.version)){
    const row=await client.from("studio_versions").select("content").eq("project_id",id).eq("id",query.version).maybeSingle();
    const prev=projectInput.safeParse(row.data?.content);
    if(!prev.success)notFound();
    data.initial={...prev.data,publication_status:"draft"};
  }
  const issues = typeof query.gallery === "string" ? query.gallery.split(",") : [];
  return <section className="admin-panel"><h1>{data.initial.translations[0]?.title ?? data.initial.slug}</h1>
    {query.saved && <p role="status">Изменения сохранены.</p>}
    {issues.includes("used") && <p role="alert">Файлы, используемые в других разделах, остались в медиатеке.</p>}
    {issues.includes("delete") && <p role="alert">Не все файлы удалось удалить. Проверьте медиатеку.</p>}
    {(issues.includes("cleanup") || issues.includes("legacy-cleanup")) && <p role="alert">Не удалось подтвердить очистку хранилища. Проверьте состояние файлов.</p>}
    {query.conflict && <p role="alert">Проект изменился. Проверьте актуальную версию перед удалением.</p>}
    {!!versions.data?.length&&<details><summary>История проекта · {versions.data.length}</summary><p>Откройте версию, проверьте поля и сохраните как черновик. Удалённые файлы не восстанавливаются.</p>{versions.data.map(r=><Link className="block underline" key={r.id} href={"/studio/projects/"+id+"?version="+r.id}>{r.created_at.slice(0,19)}</Link>)}</details>}
    {query.version&&<p role="alert">Вы просматриваете предыдущую версию. Сохранение заменит текущий проект и снимет его с публикации.</p>}
    <ProjectEditor startTab={query.tab==="7"?7:0} key={data.expected+":"+query.version} id={id} {...data} />
  </section>;
}
