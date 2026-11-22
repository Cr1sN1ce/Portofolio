import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getCatalog } from "@/content/data";
import { completeTranslation } from "@/lib/project-localization";
import { routing } from "@/i18n/routing";
import { alternatePaths, localPath, siteOrigin } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const origin=siteOrigin();
  if (!origin || process.env.PORTFOLIO_MODE === "demo") return [];
  const catalog=await getCatalog();
  const paths=["/","/projects","/about","/contact"];
  const pages = paths.flatMap(path=>routing.locales.map(locale=>({
    url:origin+localPath(locale,path),
    alternates:{languages:Object.fromEntries(Object.entries(alternatePaths(path)).map(([key,value])=>[key,origin+value]))},
  })));
  const projects = catalog.projects.flatMap(project => {
    const path = `/projects/${project.slug}`;
    const locales = routing.locales.filter(locale => project.translations.some(text=>text.locale===locale && completeTranslation(text)));
    const languages = Object.fromEntries(locales.map(locale=>[locale,origin+localPath(locale,path)]));
    return locales.map(locale=>({url:origin+localPath(locale,path),alternates:{languages}}));
  });
  return [...pages,...projects];
}
