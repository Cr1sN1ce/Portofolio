import { readFile } from "node:fs/promises";

const legacy = JSON.parse(await readFile(new URL("../src/content/legacy-projects.json",import.meta.url),"utf8"));
const translations = JSON.parse(await readFile(new URL("../src/content/legacy-translations.json",import.meta.url),"utf8"));
const literal = value => "'" + value.replaceAll("'","''") + "'";
const rows = legacy.flatMap(project => ["en","ru"].map(locale => {
  const [summary,description] = translations[project.id][locale];
  return [project.id,locale,project.title,summary,description].map(literal).join(",");
}));
process.stdout.write(`begin;
insert into public.project_translations(project_id,locale,title,summary,description)
select p.id, v.locale, v.title, v.summary, v.description
from (values
  (${rows.join("),\n  (")})
) as v(legacy_id,locale,title,summary,description)
join public.projects p on p.legacy_id = v.legacy_id
on conflict (project_id,locale) do nothing;
commit;
`);
