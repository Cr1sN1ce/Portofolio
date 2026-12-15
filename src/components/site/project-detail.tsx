import {Events} from "./events";
import Markdown from "react-markdown";
import {validLink} from "@/lib/studio-links";
import { getLocale, getTranslations } from "next-intl/server";
import { getTranslation, type Project } from "@/content/data";
import { categoryName } from "@/lib/project-localization";
import { Link, routing } from "@/i18n/routing";
import { assetHref, mediaUrl, safeUrl } from "@/lib/urls";
import { Gallery } from "./gallery";

const labels = {
  website: "visitWebsite", documentation: "documentation", download: "download",
  external: "externalPreview", releases: "releases", changelog: "changelog", gallery: "screenshots",
} as const;
const projectTypes = {
  desktop: "typeDesktop", web: "typeWeb", mobile: "typeMobile", design: "typeDesign",
  "developer-tools": "typeTools", experiments: "typeExperiments",
} as const;

export async function ProjectDetail({project, previewLocale}: {project: Project; previewLocale?:string}) {
  const preview = Boolean(previewLocale);
  const locale = previewLocale ?? await getLocale();
  const [t,text] = await Promise.all([getTranslations({locale}),getTranslation(project, locale, preview)]);
  if (!text) return null;
  const localized = text.localized;
  const translationLocale = routing.locales.find(value => value === text.locale);
  const fallback = text.locale !== locale;
  const images = project.media.filter(m => m.kind === "image").flatMap(m => {
    const src = assetHref(m.url, preview);
    return src ? [{src, caption: m.id ? localized?.mediaCaptions?.[m.id] : undefined, lang:text.locale, alt: (m.id && localized?.mediaAlt?.[m.id]) || text.title}] : [];
  });
  const videos = project.media.filter(m => m.kind === "video" && mediaUrl(m.url));
  const status = ({completed:"finished", active:"active", planned:"planned", archived:"archived"} as const)[project.lifecycle as "completed" | "active" | "planned" | "archived"] ?? "unknown";
  const type = projectTypes[project.project_type as keyof typeof projectTypes];
  const latest = project.releases.find(r=>r.recommended&&r.assets.length)??project.releases.find(release => release.channel === "stable" && release.assets.length)
    ?? project.releases.find(release => release.assets.length);
  return <article className="container section detail">
    {!preview&&<Events id={project.id}/>}
    {!preview && <Link className="site-button secondary" href="/projects">{t("back")}</Link>}
    {fallback && <p className="data-notice" role="status">{t("translationMissing")}{" "}
      {!preview && translationLocale && <Link href={`/projects/${project.slug}`} locale={translationLocale}>{translationLocale.toUpperCase()}</Link>}
    </p>}
    <header>
      <p className="technical">{project.categories.map(c => categoryName(c,locale,t)).join(" / ")}</p>
      <div lang={text.locale}>
      <h1 className="page-title">{text.title}</h1><p className="lede">{text.summary}</p>
      </div>
    </header>
    <dl className="detail-meta">
      <div><dt>{t("type")}</dt><dd>{type ? t(type) : project.project_type}</dd></div>
      <div><dt>{t("status")}</dt><dd>{t(status)}</dd></div>
      {project.year && <div><dt>{t("year")}</dt><dd>{project.year}</dd></div>}
    </dl>
    {text.description.startsWith("md:\n")?<div className="prose-text" lang={text.locale}><Markdown skipHtml disallowedElements={["img"]} urlTransform={url=>safeUrl(url)||""} components={{a:({href,children})=>href?<a href={href} target="_blank" rel="noopener noreferrer">{children}</a>:<>{children}</>}}>{text.description.slice(4)}</Markdown></div>:<p className="prose-text" lang={text.locale}>{text.description}</p>}
    {!!project.technologies.length && <ul className="tags">{project.technologies.map(name => <li key={name}>{name}</li>)}</ul>}
    {!!text.features?.length && <section lang={text.locale}><h2>{t("features")}</h2><ul className="feature-list">{text.features.map((feature,i) => <li key={i}>{feature}</li>)}</ul></section>}
    {!!Object.keys(text.specifications ?? {}).length && <section lang={text.locale}><h2>{t("specifications")}</h2><dl className="detail-meta">{Object.entries(text.specifications ?? {}).map(([key,value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl></section>}
    {!!localized?.tags?.length && <ul className="tags" lang={text.locale}>{localized.tags.map((tag,index) => <li key={index}>{tag}</li>)}</ul>}
    {!preview && latest && <a className="site-button primary" href={latest.assets.length === 1 ? `/downloads/${latest.assets[0].id}` : "#downloads"}>{t("download")} · {latest.version}</a>}
    {!!project.links.length && <div className="actions">{project.links.map((item, i) => {
      const url = validLink(item.kind,item.url)&&safeUrl(item.url);
      const label = labels[item.kind as keyof typeof labels];
      const name = item.kind === "github" ? "GitHub" : item.kind === "figma" ? "Figma" : item.kind;
      return url && item.kind !== "download" && <a key={i} className="site-button primary" href={url} data-event={item.kind==="telegram"?"telegram":item.kind.startsWith("github")?"github":"website"} target="_blank" rel="noopener noreferrer" lang={localized?.linkLabels?.[item.kind] ? text.locale : undefined}>{localized?.linkLabels?.[item.kind] || (item.kind==="telegram"?(locale==="ru"?"Следить за обновлениями":locale==="ro"?"Urmărește actualizările":"Follow Updates on Telegram"):item.kind==="github"?(locale==="ru"?"Исходный код":locale==="ro"?"Cod sursă":"Source Code"):label?t(label):name)}</a>;
    })}</div>}
    {!!images.length && <section><h2>{t("screenshots")}</h2><Gallery images={images} /></section>}
    {!!videos.length && <section><h2>{t("videos")}</h2>{videos.map((video, i) => {
      const url = assetHref(video.url, preview);
      const heading = (video.id && localized?.mediaAlt?.[video.id]) || t("videos");
      const caption = video.id && localized?.mediaCaptions?.[video.id];
      return url && <figure key={i}>
        {/\.(mp4|webm)(?:[?#]|$)/i.test(url)
          ? <video controls preload="none" poster={mediaUrl(video.poster)} src={url} aria-label={heading} />
          : <a className="site-button secondary" href={url}>{heading}</a>}
        {caption && <figcaption lang={text.locale}>{caption}</figcaption>}
      </figure>;
    })}</section>}
    {!!project.releases.length && <section id="downloads"><h2>{t("releases")}</h2>
      {project.releases.map(release => <details data-release={release.id} className="release" open={release === latest} key={release.version}>
        <summary>{release.title} {release.version} · {release.channel === "stable" ? t("stableChannel") : release.channel==="beta"?t("betaChannel"):release.channel.toUpperCase()}{release === latest && ` · ${t("latestRelease")}`} · <time dateTime={release.released_on}>{release.released_on}</time></summary>{(localized?.releaseNotes?.[release.version] || (text.locale === release.notes_locale && release.notes)) &&
          <p className="prose-text" lang={text.locale}>{localized?.releaseNotes?.[release.version] || release.notes}</p>}
        {release.requirements&&<p className="prose-text">{release.requirements}</p>}
        {release.github_url&&validLink("github",release.github_url)&&<a href={release.github_url} target="_blank" rel="noopener noreferrer">GitHub Releases</a>}
        <ul>{release.assets.map(asset => {
          const url = preview ? assetHref(asset.url,true) : `/downloads/${asset.id}`;
          return url && <li key={url}><a href={url}>{t("download")} · {asset.os} · {asset.architecture} · {asset.format}{asset.portable?" · Portable":asset.distribution?" · "+asset.distribution:""} · {new Intl.NumberFormat(locale, {style:"unit", unit:"megabyte", maximumFractionDigits:2}).format(asset.bytes / 1e6)}</a><br/><code>SHA-256 {asset.sha256}</code>
            <small> · {asset.source === "cloudflare_r2" ? "Cloudflare R2" : asset.source === "supabase" ? "Supabase Storage" : asset.source === "github" ? "GitHub Releases" : t("externalStorage")}</small>
            {asset.signature_info && <p>{t("signatureInfo")} {asset.signature_info}</p>}
          </li>;
        })}</ul>
      </details>)}
    </section>}
  </article>;
}
