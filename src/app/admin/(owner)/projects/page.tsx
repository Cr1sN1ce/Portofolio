import Link from "next/link";
import { requireOwner } from "@/lib/supabase/owner";
import { ProjectTable } from "@/components/admin/project-table";
import { addCategory } from "../../editor-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default async function Projects({searchParams}:PageProps<"/admin/projects">) {
  const client = await requireOwner();
  const query = await searchParams;
  const sort = query.sort === "slug" ? "slug" : query.sort === "publication_status" ? "publication_status" : "position";
  const {data,error} = await client.from("projects").select("id,slug,publication_status,position,featured,project_translations(locale,title)").order(sort).order("id");
  if (error) throw new Error("Не удалось получить проекты");
  return <section className="admin-panel"><div className="section-heading"><h1>Проекты</h1><Link className="site-button primary" href="/studio/projects/new">Новый проект</Link></div>
    <form className="actions"><label className="field">Сортировка<select name="sort" defaultValue={sort}><option value="position">Порядок</option><option value="slug">Адрес</option><option value="publication_status">Публикация</option></select></label><Button type="submit" variant="outline">Применить</Button></form>
    <ProjectTable data={data.map(row => ({...row,title:row.project_translations.find(t => t.locale === "ro")?.title ?? row.project_translations[0]?.title ?? row.slug}))} />
    <h2>Добавить категорию</h2>
    {query.category && <p role="alert">Проверьте имя и уникальность адреса категории.</p>}
    <form className="actions" action={addCategory}><label className="field">Адрес<Input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label><label className="field">Имя<Input name="name" required maxLength={100} /></label>{["ro","en","ru"].map(locale=><label className="field" key={locale}>{locale.toUpperCase()}<Input name={locale} maxLength={100} /></label>)}<Button type="submit">Добавить</Button></form>
  </section>;
}
