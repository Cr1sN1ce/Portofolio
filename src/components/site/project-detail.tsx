import {extensionStoreKeys, extensionStores, extensionStoreUrl, orderProjectSections} from "@/lib/project-content";
import {projectContentCopy} from "@/lib/project-content-copy";
import {InstallationGuideList,KeyFeatureList,RoadmapList} from "./project-content-sections";
import { Suspense, type ReactNode } from "react";
import Image from "next/image";
import Markdown from "react-markdown";
import { AppWindow, ArrowUpRight, Download, Globe2, Layers3, Puzzle } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { getTranslation, type Project, type Release } from "@/content/data";
import { categoryName } from "@/lib/project-localization";
import { Link, routing } from "@/i18n/routing";
import { assetHref, mediaUrl, safeUrl, unoptimizedAsset } from "@/lib/urls";
import { repository, validLink } from "@/lib/studio-links";
import { externalDownload } from "@/lib/downloads";
import { defaultLayout, formatReleaseTitle, preferredRelease, projectPlatforms, projectLayouts, releaseAnchor, releaseFragment } from "@/lib/project-experience";
import { ProjectFeedbackForm } from "./project-feedback-form";
import { PublicProjectRepository, RepoLink } from "./project-repository";
import { ProjectTech } from "./project-tech";
import { Events } from "./events";
import { CopyReleaseValue, DownloadRecommendation, ProjectSections, ReleaseAnchorEffect, ReleaseHistory, ShareProject } from "./project-interactions";
import { ProjectMediaGallery, type ProjectMedia } from "./project-media";

const layouts = {
  software: { label:"software", icon:AppWindow },
  web: { label:"web", icon:Globe2 },
  extension: {label:"extension", icon:Puzzle},
  "case-study": {label:"caseStudy", icon:Layers3},
} as const;
const platformLabels: Record<string,string> = {windows:"Windows", linux:"Linux", macos:"macOS", android:"Android", cross:"Cross-platform"};

function Content({value}: {value:string}) {
  if (!value.startsWith("md:\n")) return <p className="prose-text">{value}</p>;
  return <div className="prose-text"><Markdown skipHtml disallowedElements={["img"]} urlTransform={url => safeUrl(url) || ""}
    components={{a:({href,children})=>href?<a href={href} target="_blank" rel="noopener noreferrer">{children}</a>:<>{children}</>}}>{value.slice(4)}</Markdown></div>;
}

export async function ProjectDetail({project, previewLocale}: {project: Project; previewLocale?: string}) {
  const preview = Boolean(previewLocale);
  const locale = previewLocale ?? await getLocale();
  const t = await getTranslations({locale});
  const text = getTranslation(project, locale, preview);
  if (!text) return null;
  const meta = text.localized;
  const contentCopy=projectContentCopy(locale);
  const fallbackLocale = routing.locales.find(value => value === text.locale);
  const status = ({completed:"finished", active:"active", planned:"planned", archived:"archived"} as const)[project.lifecycle as "completed" | "active" | "planned" | "archived"] ?? "unknown";
  const projectLayout=project.translations.find(translation=>translation.localized?.layout)?.localized?.layout;
  const layout = projectLayouts.find(value => value === projectLayout) ?? defaultLayout(project.project_type);
  const LayoutIcon = layouts[layout].icon;
  const logo = meta?.logoMediaId && project.media.find(item => item.id === meta.logoMediaId && item.kind === "image");
  const logoSrc = logo && assetHref(logo.url,preview);
  const link = (kind: string) => project.links.find(item => item.kind === kind && validLink(kind, item.url));
  const github = project.links.find(item => item.kind==="github" && repository(item.url));
  const githubRepo = repository(github?.url);
  const telegram = link("telegram");
  const website = link("website");
  const demo = link("demo") ?? link("external");
  const documentation = link("documentation");
  const external = project.links.find(item=>item.kind==="download" && externalDownload(item.url));
  const externalHref = externalDownload(external?.url);
  const latest = preferredRelease(project.releases);
  const stores = layout==="extension" ? extensionStoreKeys.flatMap(store=>{
    const configured=project.translations.find(item=>item.localized?.extensionStores)?.localized?.extensionStores;
    const url=extensionStoreUrl(store,configured?.[store]) ?? (!configured ? extensionStoreUrl(store,website?.url) : undefined);
    return url ? [{kind:store,url,label:extensionStores[store].label}] : [];
  }) : [];
  const primaryStore=stores.at(0);
  const primary = primaryStore || (layout === "web" || layout === "case-study" ? website ?? demo : undefined);
  const platforms = projectPlatforms(project);
  const media: ProjectMedia[] = project.media.flatMap(item => {
    const src = assetHref(item.url,preview);
    if (!src) return [];
    return [{
      kind:item.kind, src, poster:mediaUrl(item.poster),
      alt:(item.id && meta?.mediaAlt?.[item.id]) || item.alt || (item.kind === "video" ? t("videos") : text.title),
      caption:item.id ? meta?.mediaCaptions?.[item.id] : undefined, lang:text.locale,
      videoType:/\.mp4(?:[?#]|$)/i.test(src) ? "video/mp4" : /\.webm(?:[?#]|$)/i.test(src) ? "video/webm" : undefined,
    }];
  });
  const hasNotes = (release: Release) => meta?.releaseNotes?.[release.version] || (text.locale === release.notes_locale && release.notes);
  const feedback=project.translations.some(translation=>translation.localized?.feedbackEnabled===true) && Boolean(process.env.PROJECT_FEEDBACK_RATE_SECRET && process.env.PROJECT_FEEDBACK_RATE_SECRET.length>=32) && process.env.PORTFOLIO_MODE!=="demo";
  const issues = safeUrl(meta?.issueUrl);
  const visible=(section:string)=>!meta?.hiddenSections?.some(id=>id===section);
  const sections: {id:string; label:string; content:ReactNode}[] = [{id:"overview",label:t("product.overview"),content:<div className="product-stack" lang={text.locale}>
    {layout === "case-study" && <Content value={text.description}/>}
    {meta?.keyFeatures === undefined && visible("features") && !!text.features?.length && <div><h2>{t("features")}</h2><ul className="feature-list">{text.features.map((f,i)=><li key={i}>{f}</li>)}</ul></div>}
    {layout !== "case-study" && <Content value={text.description}/>}
    {!!project.technologies.length && <div><h2>{t("product.tech")}</h2><ProjectTech technologies={project.technologies}/></div>}
    {!!meta?.tags?.length && <ul className="tags">{meta.tags.map((name,index)=><li key={index}>{name}</li>)}</ul>}
    {github && githubRepo && (preview || process.env.PORTFOLIO_MODE==="demo"
      ? <RepoLink url={github.url} name={githubRepo} title={t("product.repository")}/>
      : <Suspense fallback={<RepoLink url={github.url} name={githubRepo} title={t("product.repository")}/>}><PublicProjectRepository url={github.url} name={githubRepo} locale={locale}/></Suspense>)}
  </div>}];
  if (visible("features") && meta?.keyFeatures?.some(item=>item.visible && item.title.trim()))
    sections.push({id:"features",label:contentCopy.features,content:<div lang={text.locale}><KeyFeatureList locale={locale} heading={contentCopy.features} features={meta.keyFeatures}/></div>});
  if (media.length && visible("gallery")) {
    const gallery={id:"gallery",label:t("product.gallery"),content:<div><h2>{t("product.gallery")}</h2><ProjectMediaGallery items={media}/></div>};
    if (layout === "case-study") sections.splice(1,0,gallery);
    else sections.push(gallery);
  }
  const releaseContent=(release:Release)=><>
      {!preview && <p className="product-release-links"><a href={releaseFragment(release.version)}>{t("product.releaseLink")}</a>
        <CopyReleaseValue version={release.version} label={t("product.copyRelease")} copied={t("product.copied")} copyHint={t("product.copyHint")}/></p>}
      {hasNotes(release) && <p className="prose-text" lang={text.locale}>{hasNotes(release)}</p>}
      {release.requirements && <p className="prose-text">{release.requirements}</p>}
      {release.github_url && validLink("github",release.github_url) && <a href={release.github_url} target="_blank" rel="noopener noreferrer">GitHub Releases</a>}
      <ul className="product-assets">{release.assets.map(asset=>{
        const url = preview ? assetHref(asset.url,true) : `/downloads/${asset.id}`;
        return url && <li key={asset.id}><a href={url}>{t("download")} · {platformLabels[asset.os] || asset.os} · {asset.architecture} · {asset.format}{asset.portable?" · Portable":asset.distribution?" · "+asset.distribution:""}</a>
          <small>{new Intl.NumberFormat(locale,{style:"unit",unit:"megabyte",maximumFractionDigits:2}).format(asset.bytes / 1e6)}</small>
          {asset.sha256 && <details><summary>SHA-256</summary><code>{asset.sha256}</code> <CopyReleaseValue value={asset.sha256} label={t("product.copySha")} copied={t("product.copied")} copyHint={t("product.copySha")}/></details>}
          {asset.signature_info && <p>{t("signatureInfo")} {asset.signature_info}</p>}</li>;
      })}</ul>
  </>;
  const publicRelease = latest ?? project.releases[0];
  if (publicRelease) sections.push({id:"releases",label:t("releases"),content:<div>
    <h2>{t("releases")}</h2>
    <ReleaseAnchorEffect/>
    <div className="product-latest" data-release={publicRelease.id} id={releaseAnchor(publicRelease.version)}>
      <div className="product-facts"><span className="product-pill">{publicRelease.channel.toUpperCase()}</span><time dateTime={publicRelease.released_on}>{publicRelease.released_on}</time></div>
      <h3>{formatReleaseTitle(publicRelease)}</h3>
      {releaseContent(publicRelease)}
    </div>
    <ReleaseHistory releases={project.releases.filter(release=>release!==publicRelease).map(release=>({
      id:release.id??release.version,version:release.version,channel:release.channel,platforms:release.assets.map(asset=>asset.os),date:release.released_on,
      content:<details data-release={release.id} id={releaseAnchor(release.version)} className="release">
        <summary><strong>{formatReleaseTitle(release)}</strong> · <span>{release.channel.toUpperCase()}</span> · <time dateTime={release.released_on}>{release.released_on}</time></summary>
        {releaseContent(release)}
      </details>,
    }))} labels={{history:t("product.history"),channel:t("product.channel"),platform:t("product.platform"),
      all:t("product.all"),sort:t("product.sort"),newest:t("product.newest"),oldest:t("product.oldest"),
      more:t("product.more"),none:t("product.noReleases"),channels:{stable:t("stableChannel"),beta:t("betaChannel"),alpha:"Alpha",rc:"RC"},platforms:platformLabels}}/>
  </div>});
  if (visible("installation") && (meta?.installation || meta?.installationGuides?.length))
    sections.push({id:"installation",label:t("product.installation"),content:<div lang={text.locale}>
      <InstallationGuideList locale={locale} heading={t("product.installation")} guides={meta.installationGuides??[]} renderBody={body=><Content value={body}/>}>
        {meta.installation && <Content value={meta.installation}/>}
      </InstallationGuideList>
    </div>});
  const specs = Object.entries(text.specifications ?? {});
  if (specs.length && visible("requirements")) sections.push({id:"requirements",label:t("product.requirements"),content:<div lang={text.locale}><h2>{t("product.requirements")}</h2><dl className="product-specs">{specs.map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl></div>});
  if (visible("roadmap") && (meta?.roadmap || meta?.roadmapEntries?.length))
    sections.push({id:"roadmap",label:t("product.roadmap"),content:<div lang={text.locale}>
      <RoadmapList locale={locale} heading={t("product.roadmap")} entries={meta.roadmapEntries??[]}>
        {meta.roadmap && <Content value={meta.roadmap}/>}
      </RoadmapList>
    </div>});
  const faq=Object.entries(meta?.faq ?? {}).filter(([q,a])=>q.trim()&&a.trim());
  if (faq.length && visible("faq")) sections.push({id:"faq",label:t("product.faq"),content:<div lang={text.locale}><h2>{t("product.faq")}</h2>{faq.map(([q,a])=><details className="release" key={q}><summary>{q}</summary><p className="prose-text">{a}</p></details>)}</div>});

  if (feedback) sections.push({id:"feedback",label:t("product.feedback"),content:<div><h2>{t("product.feedback")}</h2>{preview ? <p>{t("product.feedbackPreview")}</p> : <ProjectFeedbackForm slug={project.slug} versions={project.releases.map(release=>release.version)}/>}</div>});

  const externalAction=(href:string,label:string,options?:{primary?:boolean;event?:string})=><a className={`site-button ${options?.primary?"primary":"secondary"}`} href={href} data-event={options?.event} target="_blank" rel="noopener noreferrer">{label}<ArrowUpRight size={14} aria-hidden /></a>;
  return <article className="container section detail product" data-layout={layout}>
    {!preview && <Events id={project.id}/>}
    {!preview && <nav aria-label={t("product.back")}><Link className="product-back" href="/projects">← {t("product.back")}</Link></nav>}
    {text.locale !== locale && <p className="data-notice" role="status">{t("translationMissing")}{" "}
      {!preview && fallbackLocale && <Link href={`/projects/${project.slug}`} locale={fallbackLocale}>{fallbackLocale.toUpperCase()}</Link>}
    </p>}
    <header className="product-hero">
      <div className="product-heading">
        <div className="product-logo">{logoSrc ? <Image src={logoSrc} alt="" fill sizes="74px" unoptimized={unoptimizedAsset(logoSrc)}/> : <LayoutIcon size={33} aria-hidden />}</div>
        <div className="product-intro">
          <p className="technical">{project.categories.map(category=>categoryName(category,locale,t)).join(" / ") || t(`product.${layouts[layout].label}`)}</p>
          <div lang={text.locale}>
            <h1>{text.title}</h1>
            <p className="lede">{text.summary}</p>
          </div>
        </div>
      </div>
      <div className="product-facts">
        <span className="product-pill">{t(status)}</span>
        {latest && <span className="product-pill">{latest.version} · {latest.channel.toUpperCase()} · <time dateTime={latest.released_on}>{latest.released_on}</time></span>}
        {platforms.map(os=><span key={os} className="product-pill">{platformLabels[os] || os}</span>)}
      </div>
      <div className="actions product-actions">
        {primary && externalAction(primary.url,primaryStore ? primaryStore.label : primary.kind==="website"?t("visitWebsite"):t("product.demo"),{primary:true,event:"website"})}
        {stores.slice(1).map(store=><span key={store.kind}>{externalAction(store.url,store.label,{event:"website"})}</span>)}
        {latest && (preview || primary
          ? <a className="site-button secondary" href="#releases"><Download size={15} aria-hidden />{t("product.downloads")}</a>
          : <DownloadRecommendation assets={latest.assets} labels={{download:t("download"),choose:t("product.choose")}}/>)}
        {!latest && externalHref && externalAction(externalHref,t("download"),{primary:!primary})}
        {website && primary!==website && !stores.some(store=>store.url===website.url) && externalAction(website.url,t("visitWebsite"),{event:"website"})}
        {demo && primary!==demo && externalAction(demo.url,t("product.demo"),{event:"website"})}
        {github && externalAction(github.url,meta?.linkLabels?.github || t("product.source"),{event:"github"})}
        {telegram && externalAction(telegram.url,meta?.linkLabels?.telegram || t("product.telegram"),{event:"telegram"})}
        {documentation && externalAction(documentation.url,t("documentation"))}
        {issues ? externalAction(issues,t("product.issue")) : feedback && <a className="site-button secondary" href="#feedback">{t("product.issue")}</a>}
        {project.links.filter(item=>["figma","gallery","releases","github-releases","changelog"].includes(item.kind)&&validLink(item.kind,item.url)).map((item,i)=><span key={item.kind+i}>{externalAction(item.url,meta?.linkLabels?.[item.kind]||item.label||({figma:"Figma",gallery:t("product.gallery"),releases:t("releases"),"github-releases":"GitHub Releases",changelog:t("changelog")} as Record<string,string>)[item.kind])}</span>)}
        {!preview && <ShareProject title={text.title} label={t("product.share")} copied={t("product.copied")} copyHint={t("product.copyHint")}/>}
      </div>
    </header>
    <div className="product-grid">
      <div className="product-main"><ProjectSections sections={orderProjectSections(sections,project.translations.find(item=>item.localized?.sectionOrder)?.localized?.sectionOrder)} label={t("product.sections")}/></div>
      <aside className="product-sidebar">
        <dl>
          <div><dt>{t("type")}</dt><dd>{t(`product.${layouts[layout].label}`)}</dd></div>
          <div><dt>{t("status")}</dt><dd>{t(status)}</dd></div>
          {project.year && <div><dt>{t("year")}</dt><dd>{project.year}</dd></div>}
          {latest && <div><dt>{t("latestRelease")}</dt><dd><a href={releaseFragment(latest.version)}>{latest.version}<ArrowUpRight size={13} aria-hidden /></a></dd></div>}
        </dl>
        {!!project.technologies.length && <ul className="tags">{project.technologies.slice(0,5).map(name=><li key={name}>{name}</li>)}</ul>}
      </aside>
    </div>
  </article>;
}
