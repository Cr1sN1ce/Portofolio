import { ProjectEditor } from "@/components/admin/project-editor";
import { projectEditorData } from "@/lib/admin-project";

export default async function NewProject({searchParams}:PageProps<"/admin/projects/new">) {
  const {copy}=await searchParams;
  const data = await projectEditorData(typeof copy==="string"?copy:undefined);
  if(data&&copy){data.initial={...data.initial,slug:data.initial.slug.slice(0,89)+"-copy",publication_status:"draft",featured:false};data.expected=undefined}
  if (!data) return null;
  return <section className="admin-panel"><h1>Новый проект</h1><ProjectEditor key={String(copy||"new")} {...data} /></section>;
}
