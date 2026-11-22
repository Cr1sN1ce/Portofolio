import { getTranslation, type Project } from "./data";

export function filterProjects(projects: Project[], filters: Record<string, string | string[] | undefined>, locale: string) {
  const search = typeof filters.q === "string" ? filters.q.trim().slice(0, 150).toLocaleLowerCase(locale) : "";
  const matching = projects.filter(project => {
    if (filters.category && !project.categories.some(category => category.slug === filters.category)) return false;
    if (filters.featured === "1" && !project.featured) return false;
    const text = getTranslation(project, locale);
    return !!text && [text.title, text.summary, ...project.technologies].join(" ").toLocaleLowerCase(locale).includes(search);
  });
  if (filters.sort === "title") matching.sort((a,b) => (getTranslation(a, locale)?.title ?? a.slug).localeCompare(getTranslation(b, locale)?.title ?? b.slug, locale));
  if (filters.sort === "new") matching.sort((a,b) => (b.published_at ?? String(b.year ?? "")).localeCompare(a.published_at ?? String(a.year ?? "")));
  return matching;
}
