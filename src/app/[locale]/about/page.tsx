import { CvDownloads } from "@/components/site/cv-downloads";
import { readPageText, readSettings } from "@/content/database";
import { mediaUrl, unoptimizedAsset } from "@/lib/urls";
import { pageMetadata } from "@/lib/seo";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { getCatalog } from "@/content/data";
import { Link } from "@/i18n/routing";

export const generateMetadata=({params}:PageProps<"/[locale]/about">)=>pageMetadata(params,"about","/about","aboutMe","bio");

export default async function About() {
  const [t, catalog, locale, settings] = await Promise.all([getTranslations(), getCatalog(),getLocale(),readSettings()]);
  const content=await readPageText("about",locale);
  const portrait=mediaUrl(settings.portrait) ?? "/brand/portrait.jpg";
  const technologies = [...new Set(catalog.projects.flatMap(p => p.technologies))];
  return <>
  <section className="container section about-grid about-page">
    <div><p className="technical">{t("role")}</p><h1 className="page-title">{content.title || t("aboutMe")}</h1>
      <p className="lede prose-text">{content.body || t("bio")}</p><p>{t("location")}</p>
      <Link href="/contact" className="site-button primary">{t("contact")}</Link><CvDownloads />
      {!!technologies.length && <div className="section"><h2>{t("technologies")}</h2><ul className="tags large-tags">{technologies.map(tech => <li key={tech}>{tech}</li>)}</ul></div>}
    </div>
    <Image src={portrait} unoptimized={unoptimizedAsset(portrait)} width={719} height={1280} sizes="(max-width: 680px) 90vw, 28rem" alt="Cr1s N1ce" />
  </section>
  <section className="container section">
    <h2>{content.education || t("education")}</h2>
    <ol className="education-list">
      <li>
        <p className="technical">{content.collegeYears || t("collegeYears")}</p>
        <div><h3>{content.college || t("college")}</h3><p className="prose-text">{content.collegeDescription || t("collegeDescription")}</p></div>
      </li>
    </ol>
  </section>
  </>;
}
