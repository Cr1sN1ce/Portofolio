import { notFound } from "next/navigation";
import { ProjectEditor } from "@/components/admin/project-editor";
import { projectEditorData } from "@/lib/admin-project";

export default async function EditProject({params,searchParams}:PageProps<"/admin/projects/[id]">) {
  const [{id},query] = await Promise.all([params,searchParams]);
  const data = await projectEditorData(id);
  if (!data) notFound();
  const issues = typeof query.gallery === "string" ? query.gallery.split(",") : [];
  return <section className="admin-panel"><h1>{data.initial.translations[0]?.title ?? data.initial.slug}</h1>
    {query.saved && <p role="status">Изменения сохранены.</p>}
    {issues.includes("used") && <p role="alert">Файлы, используемые в других разделах, остались в медиатеке.</p>}
    {issues.includes("delete") && <p role="alert">Не все файлы удалось удалить. Проверьте медиатеку.</p>}
    {(issues.includes("cleanup") || issues.includes("legacy-cleanup")) && <p role="alert">Не удалось подтвердить очистку хранилища. Проверьте состояние файлов.</p>}
    {query.conflict && <p role="alert">Проект изменился. Проверьте актуальную версию перед удалением.</p>}
    <ProjectEditor key={data.expected} id={id} {...data} />
  </section>;
}
