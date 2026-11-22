import { readFile, writeFile } from "node:fs/promises";

const projects = JSON.parse(await readFile(new URL("../src/content/legacy-projects.json", import.meta.url)));
const literal = value => value == null ? "null" : "'" + String(value).replaceAll("'", "''") + "'";
const statements = ["begin;"];
for (const [position, p] of projects.entries()) {
  const id = literal(p.id);
  const project = "(select id from public.projects where legacy_id = " + id + ")";
  statements.push(`insert into public.projects(legacy_id,slug,project_type,publication_status,lifecycle,featured,position,year)
    values (${id},${id},${literal(p.category)},'published','completed',${["language-binder","portfolio-web","n1ce-hotel"].includes(p.id)},${position},${Number(p.year)}) on conflict(legacy_id) do nothing;`);
  statements.push(`insert into public.project_translations(project_id,locale,title,summary,description)
    values(${project},'ro',${literal(p.title)},${literal(p.shortDesc)},${literal(p.description)}) on conflict do nothing;`);
  statements.push(`insert into public.project_categories select ${project},id from public.categories where slug = ${literal(p.category)} on conflict do nothing;`);
  for (const [i, tech] of (p.languages ?? []).entries()) {
    statements.push(`insert into public.technologies(name) values(${literal(tech)}) on conflict do nothing;`);
    statements.push(`insert into public.project_technologies select ${project},id,${i} from public.technologies where name = ${literal(tech)} on conflict do nothing;`);
  }
  for (const [kind, url] of Object.entries({website:p.demoUrl,github:p.githubUrl,download:p.downloadUrl,figma:p.figmaUrl})) {
    if (!url || !/^https?:\/\//.test(url)) continue;
    statements.push(`insert into public.project_links(project_id,kind,url) values(${project},${literal(kind)},${literal(url)}) on conflict do nothing;`);
  }
  statements.push(`insert into public.redirects(legacy_id,project_id) values(${id},${project}) on conflict do nothing;`);
}
statements.push("commit;");
await writeFile(new URL("../supabase/migrations/202611210003_legacy_seed.sql", import.meta.url),statements.join("\n")+"\n");
