import { ProjectEditor } from "@/components/admin/project-editor";
import { projectEditorData } from "@/lib/admin-project";

export default async function NewProject() {
  const data = await projectEditorData();
  if (!data) return null;
  return <section className="admin-panel"><h1>Новый проект</h1><ProjectEditor {...data} /></section>;
}
