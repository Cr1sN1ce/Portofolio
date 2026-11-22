import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { getProject, getTranslation } from "@/content/data";
import { readSettings } from "@/content/database";
import { routing } from "@/i18n/routing";
import { localPath, seo, siteOrigin } from "@/lib/seo";
import { completeTranslation } from "@/lib/project-localization";
import { ProjectDetail } from "@/components/site/project-detail";

export async function generateMetadata({params}:PageProps<"/[locale]/projects/[slug]">) {
  const {locale,slug}=await params;
  if (!hasLocale(routing.locales,locale)) notFound();
  const [{available,project},settings]=await Promise.all([getProject(slug),readSettings()]);
  const text=project && getTranslation(project,locale);
  if (!available) return {robots:{index:false,follow:false}};
  if (!project || !text) notFound();
  const cover=project.media.find(m=>m.cover && m.kind==="image") ?? project.media.find(m=>m.kind==="image");
  const path = `/projects/${slug}`;
  const contentLocale = routing.locales.find(value => value === text.locale) ?? locale;
  const metadata = seo(contentLocale,path,text.localized?.seoTitle || `${text.title} | ${settings.seoTitle}`,text.localized?.seoDescription || text.summary,cover?.url ?? settings.portrait);
  if (siteOrigin()) {
    const valid = routing.locales.filter(value => project.translations.some(translation => translation.locale === value && completeTranslation(translation)));
    metadata.alternates = { canonical:localPath(contentLocale,path), languages:Object.fromEntries(valid.map(value=>[value,localPath(value,path)])) };
    if (locale !== contentLocale) metadata.robots = {index:false,follow:true};
  }
  return metadata;
}

export default async function ProjectPage({params}: PageProps<"/[locale]/projects/[slug]">) {
  const {slug} = await params;
  const { available, project } = await getProject(slug);
  if (!available) {
    const t=await getTranslations();
    return <section className="container section"><h1 className="page-title">{t("unavailable")}</h1></section>;
  }
  if (!project) notFound();
  return <ProjectDetail project={project} />;
}
