import { getTranslations } from "next-intl/server";
import { categoryName } from "@/lib/project-localization";
import Image from "next/image";
import { AppWindow, Code2, PanelsTopLeft } from "lucide-react";
import { Link } from "@/i18n/routing";
import { getTranslation, type Project } from "@/content/data";
import { mediaUrl, unoptimizedAsset } from "@/lib/urls";

export async function ProjectCard({project, locale, noImage}: {project: Project; locale: string; noImage: string}) {
  const t = await getTranslations({locale});
  const text = getTranslation(project, locale);
  if (!text) return null;
  const media = project.media.find(m => m.kind === "image" && m.cover) ?? project.media.find(m => m.kind === "image");
  const cover = mediaUrl(media?.url);
  const Icon = project.project_type === "desktop" ? AppWindow : project.project_type === "design" ? PanelsTopLeft : Code2;
  return <article className="project-card">
    <Link href={`/projects/${project.slug}`} aria-label={text.title} className={`project-cover ${project.project_type}`}>
      {cover ? <Image src={cover} alt={(media?.id && text.localized?.mediaAlt?.[media.id]) || ""} fill unoptimized={unoptimizedAsset(cover)} sizes="(max-width: 680px) 100vw, 35vw" /> :
        <><Icon size={42} strokeWidth={1.1} aria-hidden /><span>{noImage}</span></>}
    </Link>
    <div className="project-card-body">
      <div className="technical">{project.categories.map(c => categoryName(c,locale,t)).join(" / ")}</div>
      <h3 lang={text.locale}><Link href={`/projects/${project.slug}`}>{text.title}</Link></h3>
      <p lang={text.locale}>{text.summary}</p>
      {text.locale !== locale && <p className="technical">{t("translationMissing")}</p>}
      {!!project.technologies.length && <ul className="tags">{project.technologies.map(tag => <li key={tag}>{tag}</li>)}</ul>}
    </div>
  </article>;
}
