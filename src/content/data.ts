import { completeTranslation } from "@/lib/project-localization";
import { normalizeDisplayText } from "@/lib/display-text";
import { readPublicCatalog, readPublicProject } from "./database";
import legacy from "./legacy-projects.json";
import type { hideableSections, ProjectStructuredContent } from "@/lib/project-content";
import type { ProjectLayout } from "@/lib/project-experience";
import { safeUrl } from "@/lib/urls";

export type Translation = {locale: string; title: string; summary: string; description: string; features?: string[]; specifications?: Record<string, string>;
  localized?: ProjectStructuredContent & {seoTitle?:string;seoDescription?:string;tags?:string[];linkLabels?:Record<string,string>;mediaAlt?:Record<string,string>;mediaCaptions?:Record<string,string>;releaseNotes?:Record<string,string>;layout?:ProjectLayout|"";installation?:string;roadmap?:string;faq?:Record<string,string>;logoMediaId?:string;feedbackEnabled?:boolean;hiddenSections?:(typeof hideableSections)[number][];issueUrl?:string};
};
export type Media = {id?: string; kind: "image" | "video"; url: string; alt: string; poster?: string | null; cover: boolean; position: number};
export type ProjectLink = {kind: string; label?: string | null; url: string};
export type ReleaseAsset = {distribution?:string|null;id: string; portable: boolean; source: "cloudflare_r2" | "supabase" | "github" | "external"; signature_info: string | null; os: string; architecture: string; format: string; bytes: number; sha256: string; url: string};
export type Release = {id?:string;title?:string;requirements?:string;recommended?:boolean;github_url?:string|null;version: string; channel: "stable" | "beta" | "alpha" | "rc"; released_on: string; notes: string; notes_locale: string | null; assets: ReleaseAsset[]};
export type Project = {
  id: string; legacy_id?: string | null; slug: string; project_type: string; lifecycle: string;
  open_source: boolean | null; featured: boolean; position: number; year: number | null; published_at?: string | null;
  translations: Translation[]; categories: Category[]; technologies: string[];
  media: Media[]; links: ProjectLink[]; releases: Release[];
};
export type Category = {slug: string; name: string; localized_names?: Record<string,string>};

export const legacyProjects: Project[] = legacy.map((p, position) => ({
  id: p.id, legacy_id: p.id, slug: p.id, project_type: p.category, lifecycle: p.status === "Finalizat" ? "completed" : "unknown",
  open_source: null, featured: ["language-binder", "portfolio-web", "n1ce-hotel"].includes(p.id),
  position, year: Number(p.year),
  translations: [{locale: "ro", title: p.title, summary: p.shortDesc, description: p.description}],
  categories: [{slug: p.category, name: p.category[0].toUpperCase() + p.category.slice(1)}],
  technologies: p.languages ?? [],
  media: p.screenshots.map((url, position) => ({kind: "image", url, alt: p.title, cover: position === 0, position})),
  links: Object.entries({download: p.downloadUrl, github: p.githubUrl, website: p.demoUrl, figma: p.figmaUrl})
    .flatMap(([kind, value]) => { const url = safeUrl(value); return url ? [{kind, url}] : []; }),
  releases: [],
}));

export function getTranslation(project: Pick<Project, "translations">, locale: string, allowIncomplete = false) {
  const available = allowIncomplete ? project.translations : project.translations.filter(completeTranslation);
  const translation = available.find(t => t.locale === locale)
    ?? available.find(t => t.locale === "ro") ?? available[0];
  if (!translation) return translation;
  return {
    ...translation,
    summary: normalizeDisplayText(translation.summary),
    description: normalizeDisplayText(translation.description),
    title: normalizeDisplayText(translation.title),
    features: translation.features?.map(normalizeDisplayText),
    specifications: translation.specifications && Object.fromEntries(
      Object.entries(translation.specifications).map(([key, value]) => [normalizeDisplayText(key), normalizeDisplayText(value)]),
    ),
  };
}

const demoAdditions: Project[] = ["N1ceClicker","N1ceOS"].map((title,i)=>{
  const slug=i?"n1ce-os":"n1ce-clicker";
  const text=i ? [
    ["ru","Две оболочки одного рабочего стола.","В FurrOS панель задач находится внизу. В Chocolate OS приложения собраны справа, а в настройках можно выбрать оформление рабочего стола."],
    ["en","Two looks for one desktop.","FurrOS puts the taskbar along the bottom. Chocolate OS moves apps to a side dock and shows desktop styles in Settings."],
    ["ro","Două stiluri pentru același desktop.","FurrOS are bara de activități jos. Chocolate OS grupează aplicațiile în dreapta și afișează temele în setări."]
  ] : [
    ["ru","Интерактивный счётчик кликов.","В демонстрации на главной нажимайте клавиши 1×, 2× и 5×. Каждая прибавляет к счёту указанное число."],
    ["en","An interactive click counter.","Press the 1×, 2× and 5× keys on the home page to add their values to your score."],
    ["ro","Un contor interactiv de clicuri.","Apasă tastele 1×, 2× și 5× de pe pagina principală pentru a adăuga valorile lor la scor."]
  ];
  return {id:slug,slug,project_type:"desktop",lifecycle:"unknown",open_source:null,featured:true,
    position:legacyProjects.length+i,year:null,technologies:[],links:[],releases:[],
    categories:[{slug:"desktop",name:"Desktop"}],
    translations:text.map(([locale,summary,description])=>({locale,title,summary,description})),
    media:i?["furros","chocolate"].map((file,position)=>({kind:"image" as const,url:"/showcase/"+file+".png",alt:position?"Chocolate OS":"FurrOS",cover:!position,position})):[]
  };
});
const demoProjects=[...legacyProjects,...demoAdditions];

// Keep the supplied screenshots on the published OS page until CMS media is set.
function withShowcaseMedia(project: Project) {
  if (project.slug !== "n1ce-os" || project.media.length) return project;
  return {...project, media:demoAdditions.find(p=>p.slug===project.slug)!.media};
}

export async function getCatalog() {
  if (process.env.PORTFOLIO_MODE !== "demo") {
    const catalog=await readPublicCatalog();
    return {...catalog,projects:catalog.projects.map(withShowcaseMedia)};
  }
  return {projects: demoProjects, categories: [...new Map(demoProjects.flatMap(p => p.categories).map(c => [c.slug, c])).values()], available: true, demo: true};
}

export async function getProject(slug: string) {
  if (process.env.PORTFOLIO_MODE !== "demo") {
    const result=await readPublicProject(slug);
    return {...result,project:result.project && withShowcaseMedia(result.project)};
  }
  if (process.env.PORTFOLIO_E2E_FIXTURES === "1" && slug.startsWith("qa-rc2-")) {
    const {projectExperienceFixture} = await import("./project-experience-fixtures");
    return {available:true, project:projectExperienceFixture(slug)};
  }
  return {available:true, project:demoProjects.find(project => project.slug === slug) ?? null};
}
