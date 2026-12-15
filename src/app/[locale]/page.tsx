import { Showcase } from "@/components/site/showcase";
import { CvDownloads } from "@/components/site/cv-downloads";
import { SocialLinks } from "@/components/site/social-links";
import { readPageText, readSettings } from "@/content/database";
import { mediaUrl, unoptimizedAsset } from "@/lib/urls";
import { pageMetadata } from "@/lib/seo";
import Image from "next/image";
import { AppWindow, Braces, Layers3 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/routing";
import { getCatalog, getTranslation } from "@/content/data";
import { ProjectCard } from "@/components/site/project-card";

export const generateMetadata=({params}:PageProps<"/[locale]">)=>pageMetadata(params,"home","/","hero1","intro");

export default async function Home() {
  const [t, locale, catalog] = await Promise.all([getTranslations(), getLocale(), getCatalog()]);
  const [home,about,settings]=await Promise.all([readPageText("home",locale),readPageText("about",locale),readSettings()]);
  const portrait=mediaUrl(settings.portrait) ?? "/brand/portrait.jpg";
  const usedCategories = new Set(catalog.projects.flatMap(p => p.categories.map(c => c.slug)));
  const technologies = [...new Set(catalog.projects.flatMap(p => p.technologies))];
  const featured = catalog.projects.filter(project => project.featured).slice(0, 4);

  const scenes = new Map([["file-organizer","folder"],["n1ce-clicker","keys"],["n1ce-os","os"]]);
  const sceneFor = (p:typeof catalog.projects[number]) => scenes.get(p.slug) ?? scenes.get(p.legacy_id || "") ?? scenes.get(p.slug.replace(/^n1ce(clicker|os)$/, "n1ce-$1"));
  const ordered = [...Array.from(scenes.values(), kind => catalog.projects.find(p => sceneFor(p) === kind)), ...featured, ...catalog.projects];
  const slides = [...new Set(ordered)].flatMap(p => {
    if (!p) return [];
    const text = getTranslation(p,locale);
    if (!text) return [];
    return [{
      slug:p.slug, title:text.title, lang:text.locale, summary:text.summary,
      kind:sceneFor(p) || "stack",
      tags:[...new Set([...p.technologies, p.project_type, String(p.year || text.title), text.title])]
    }];
  }).slice(0,3);

  return <>
    <Showcase slides={slides} />
    <section className="hero-section">
      <div className="container hero-grid">
        <div className="hero-copy">
          <p className="technical hero-role"><span />{t("role")}</p>
          <h1>{home.title || t("hero1")}<br /><em>{home.subtitle || t("hero2")}</em></h1>
          <p className="hero-description">{home.body || t("intro")}</p>
          <div className="actions"><Link className="site-button primary" href="/projects">{t("explore")}</Link><Link className="site-button secondary" href="/about">{t("aboutMe")}</Link></div>
          <p className="technical hero-location">Cr1s N1ce <span>·</span> {t("location")}</p>
          <SocialLinks locale={locale} settings={settings} surface="home" /><CvDownloads />
        </div>
        <figure className="hero-visual">
          <svg className="hero-geometry" viewBox="0 0 580 540" preserveAspectRatio="none" aria-hidden>
            <path d="M51 371C-8 251 66 98 191 70c69-16 104 6 175-21 92-35 154 8 177 82 29 94-6 263-87 330-81 69-181 50-268 49C107 509 79 432 51 371Z" fill="#dbeaff"/>
            <path d="M71 432C7 338 87 248 149 188c57-55 99-104 169-111 105-10 195 28 230 112 26 66 20 187-51 237-49 35-136 40-206 74-99 48-173 1-220-68Z" fill="#1098f7"/>
            <path d="M183 499c48-7 94-48 149-62 77-19 164-14 206-97 23-46 13-84 9-111" fill="none" stroke="#bce4ff" strokeWidth="1.5"/>
            <path d="M22 361c-45-132 85-265 201-287 82-15 116-5 181-37 70-34 136 14 158 65" fill="none" stroke="#528cc9" strokeWidth="1"/>
            <circle cx="96" cy="451" r="7" fill="#9eb25d"/><circle cx="534" cy="87" r="5" fill="#9eb25d"/>
            <path d="M27 318h25m-12-12v24M532 410h26m-13-13v26" stroke="#075694" strokeWidth="1.5"/>
          </svg>
          <div className="portrait-frame"><Image src={portrait} unoptimized={unoptimizedAsset(portrait)} alt="Cr1s N1ce" width={719} height={1280} sizes="(max-width: 680px) 70vw, 360px" preload /></div>
        </figure>
      </div>
    </section>
    {catalog.demo && <p className="container data-notice">{t("demoNotice")}</p>}
    {catalog.available ? <section className="metrics"><div className="container metrics-grid">
      <div><strong>{String(catalog.projects.length).padStart(2, "0")}</strong><span>{t("published")}</span></div>
      <div><strong>{String(usedCategories.size).padStart(2, "0")}</strong><span>{t("categories")}</span></div>
      <div><strong>{String(technologies.length).padStart(2, "0")}</strong><span>{t("technologies")}</span></div>
    </div></section> : <p className="container data-notice" role="status">{t("unavailable")}</p>}
    {!!featured.length && <section className="container section">
      <div className="section-heading"><h2>{t("selected")}</h2><Link className="site-button secondary" href="/projects">{t("catalog")}</Link></div>
      <div className="project-grid">{featured.map(p => <ProjectCard key={p.id} project={p} locale={locale} noImage={t("noImage")} />)}</div>
    </section>}
    <section className="about-band"><div className="container section about-grid">
      <div><h2>{about.title || t("aboutMe")}</h2><p className="prose-text">{about.body || t("bio")}</p><Link className="site-button secondary" href="/about">{t("about")}</Link></div>
      {!!technologies.length && <div><h2>{t("technologies")}</h2><ul className="tags large-tags">{technologies.map(tag => <li key={tag}>{tag}</li>)}</ul></div>}
    </div></section>
    <section className="container section"><h2>{t("focus")}</h2>
      <div className="focus-grid">{([[AppWindow, "desktop"], [Braces, "web"], [Layers3, "design"]] as const).map(([Icon, key]) => <div key={key}><Icon aria-hidden /><h3>{t(key)}</h3></div>)}</div>
    </section>
    <section className="container contact-band"><h2>{t("cta")}</h2><Link className="site-button primary" href="/contact">{t("contact")}</Link></section>
  </>;
}
