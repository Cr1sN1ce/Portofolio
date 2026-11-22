import { categoryName } from "@/lib/project-localization";
import { pageMetadata } from "@/lib/seo";
import { getLocale, getTranslations } from "next-intl/server";
import { getCatalog } from "@/content/data";
import { filterProjects } from "@/content/catalog-filter";
import { ProjectCard } from "@/components/site/project-card";

export const generateMetadata=({params}:PageProps<"/[locale]/projects">)=>pageMetadata(params,"projects","/projects","projects","intro");

export default async function Projects({searchParams}: PageProps<"/[locale]/projects">) {
  const [t, locale, filters, catalog] = await Promise.all([getTranslations(), getLocale(), searchParams, getCatalog()]);
  const value = (key: string, fallback = "") => typeof filters[key] === "string" ? filters[key] : fallback;
  const projects = filterProjects(catalog.projects, filters, locale);
  return <section className="container section">
    <h1 className="page-title">{t("projects")}</h1>
    {catalog.demo && <p className="data-notice">{t("demoNotice")}</p>}
    {catalog.available ? <>
      <form className="catalog-filters">
        <label>{t("search")}<input name="q" type="search" defaultValue={value("q")} maxLength={150} /></label>
        <label>{t("categories")}<select name="category" defaultValue={value("category")}>
          <option value="">{t("all")} ({catalog.projects.length})</option>
          {catalog.categories.map(category => <option key={category.slug} value={category.slug}>{categoryName(category,locale,t)} ({catalog.projects.filter(p => p.categories.some(c => c.slug === category.slug)).length})</option>)}
        </select></label>
        <label>{t("sort")}<select name="sort" defaultValue={value("sort")}><option value="">{t("defaultOrder")}</option><option value="new">{t("newest")}</option><option value="title">{t("alphabetical")}</option></select></label>
        <label>{t("layout")}<select name="view" defaultValue={value("view")}><option value="grid">{t("grid")}</option><option value="list">{t("list")}</option></select></label>
        <label className="check-label"><input type="checkbox" name="featured" value="1" defaultChecked={filters.featured === "1"} />{t("featured")}</label>
        <button className="site-button primary">{t("apply")}</button>
      </form>
      <p className="result-count" aria-live="polite">{t("projects")} · {projects.length}</p>
      {projects.length ? <div className={`project-grid ${filters.view === "list" ? "project-list" : ""}`}>{projects.map(project => <ProjectCard key={project.id} project={project} locale={locale} noImage={t("noImage")} />)}</div> : <p>{t("empty")}</p>}
    </> : <p role="status">{t("unavailable")}</p>}
  </section>;
}
