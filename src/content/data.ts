import { completeTranslation } from "@/lib/project-localization";
import { normalizeDisplayText } from "@/lib/display-text";
import { readPublicCatalog, readPublicProject } from "./database";
import legacy from "./legacy-projects.json";
import { safeUrl } from "@/lib/urls";

export type Translation = {locale: string; title: string; summary: string; description: string; features?: string[]; specifications?: Record<string, string>;
  localized?: {seoTitle?:string;seoDescription?:string;tags?:string[];linkLabels?:Record<string,string>;mediaAlt?:Record<string,string>;mediaCaptions?:Record<string,string>;releaseNotes?:Record<string,string>};
};
export type Media = {id?: string; kind: "image" | "video"; url: string; alt: string; poster?: string | null; cover: boolean; position: number};
export type ProjectLink = {kind: string; label?: string | null; url: string};
export type ReleaseAsset = {id: string; portable: boolean; source: "cloudflare_r2" | "supabase" | "github" | "external"; signature_info: string | null; os: string; architecture: string; format: string; bytes: number; sha256: string; url: string};
export type Release = {version: string; channel: "stable" | "beta"; released_on: string; notes: string; notes_locale: string | null; assets: ReleaseAsset[]};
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

export async function getCatalog() {
  if (process.env.PORTFOLIO_MODE !== "demo") {
    return readPublicCatalog();
  }
  return {projects: legacyProjects, categories: [...new Map(legacyProjects.flatMap(p => p.categories).map(c => [c.slug, c])).values()], available: true, demo: true};
}

export async function getProject(slug: string) {
  if (process.env.PORTFOLIO_MODE !== "demo") return readPublicProject(slug);
  return {available:true, project:legacyProjects.find(project => project.slug === slug) ?? null};
}
