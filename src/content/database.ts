import {parsePlacements} from "@/lib/placements";
import { externalDownload } from "@/lib/downloads";
import { readSocialLinks } from "@/lib/social-links";
import { cache } from "react";
import { normalizeDisplayText } from "@/lib/display-text";
import { publicClient } from "@/lib/supabase/public";
import type { Category, Project, Translation } from "./data";

type Asset = {id: string; kind: "image" | "video" | "installer" | "document"; object_path: string | null; url: string | null; alt: string; poster: string | null; provider?: string};
type ProjectRow = Omit<Project, "categories" | "technologies" | "media" | "translations" | "links" | "releases"> & {
  project_translations: Translation[];
  project_categories: {categories: Category | null}[];
  project_technologies: {position: number; technologies: {name: string} | null}[];
  project_media: {position: number; cover: boolean; media_assets: Asset | null}[];
  project_links: (Project["links"][number] & {position:number})[];
  project_releases?: (Omit<Project["releases"][number], "assets"> & {
    release_assets: (Omit<Project["releases"][number]["assets"][number], "url"> & {url: string | null; external_verified: boolean; media_assets: Asset | null})[];
  })[];
};

export const projectSelect = `id,legacy_id,slug,project_type,lifecycle,open_source,featured,position,year,published_at,
  project_translations(locale,title,summary,description,features,specifications,localized),
  project_categories(categories(slug,name,localized_names)),
  project_technologies(position,technologies(name)),
  project_media(position,cover,media_assets(id,kind,object_path,url,alt,poster)),
  project_links(kind,label,url,position),
  project_releases(id,title,requirements,recommended,github_url,version,channel,released_on,notes,notes_locale,release_assets(id,distribution,os,architecture,format,bytes,sha256,url,external_verified,portable,source,signature_info,media_assets(id,kind,object_path,url,alt,poster,provider)))`;

const catalogSelect = projectSelect.slice(0, projectSelect.indexOf(",\n  project_releases")).replace(",localized", "");

export function assetUrl(asset: {id: string; url: string | null; object_path: string | null} | null) {
  if (!asset) return null;
  return asset.url ?? (asset.object_path ? `/api/media/${asset.id}/${asset.object_path.split("/").at(-1)}` : null);
}

export function mapProject(row: ProjectRow): Project {
  return {
    id: row.id, legacy_id: row.legacy_id, slug: row.slug, project_type: row.project_type, lifecycle: row.lifecycle,
    open_source: row.open_source, featured: row.featured, position: row.position, year: row.year, published_at: row.published_at,
    translations: row.project_translations,
    categories: row.project_categories.flatMap(item => item.categories ?? []),
    technologies: row.project_technologies.sort((a,b) => a.position - b.position).flatMap(item => item.technologies?.name ?? []),
    media: row.project_media.sort((a,b) => a.position-b.position).flatMap(({media_assets: asset, ...placement}) => {
      const url = assetUrl(asset);
      return asset && (asset.kind === "image" || asset.kind === "video") && url ? [{...placement, url, id:asset.id, kind:asset.kind, alt:asset.alt, poster:asset.poster}] : [];
    }),
    links: row.project_links.sort((a,b) => a.position-b.position),
    releases: (row.project_releases ?? []).sort((a,b) => b.released_on.localeCompare(a.released_on) || b.version.localeCompare(a.version, "en", {numeric:true})).map(release => ({
      id:release.id,title:release.title,requirements:release.requirements,recommended:release.recommended,github_url:release.github_url,version:release.version, channel:release.channel, released_on:release.released_on, notes:normalizeDisplayText(release.notes), notes_locale:release.notes_locale,
      assets: release.release_assets.flatMap(({media_assets, external_verified, ...asset}) => {
        const url = asset.url ? (external_verified ? externalDownload(asset.url) : null) : assetUrl(media_assets);
        return url ? [{...asset, source: media_assets?.provider === "cloudflare_r2" ? "cloudflare_r2" : asset.source, url}] : [];
      }),
    })),
  };
}

export const readPublicCatalog = cache(async () => {
  const client = publicClient();
  if (!client) return {projects: [], categories: [], available: false, demo: false};
  try {
    const categories = Promise.resolve(client.from("categories").select("slug,name,localized_names").order("name"));
    const projects: Project[] = [];
    for (let offset = 0; ; offset += 100) {
      const result = await client.from("projects").select(catalogSelect)
        .eq("publication_status","published").order("position").order("id").range(offset, offset + 99).overrideTypes<ProjectRow[], {merge:false}>();
      if (result.error) throw result.error;
      projects.push(...result.data.map(mapProject).filter(project => project.translations.length));
      if (result.data.length < 100) break;
    }
    const taxonomy = await categories;
    if (taxonomy.error) throw taxonomy.error;
    return {projects, categories:taxonomy.data, available:true, demo:false};
  } catch (error) {
    console.error("Portfolio catalog unavailable", error instanceof Error ? error.message : "Supabase query failed");
    return {projects:[], categories:[], available:false, demo:false};
  }
});

export const readPublicProject = cache(async (slug: string) => {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 100) return {available:true,project:null};
  const client = publicClient();
  if (!client) return { available: false, project: null };
  try {
    const { data, error } = await client.from("projects").select(projectSelect)
      .eq("publication_status","published").eq("slug",slug).maybeSingle().overrideTypes<ProjectRow,{merge:false}>();
    return { available: !error, project: data ? mapProject(data) : null };
  } catch {
    return { available: false, project: null };
  }
});

export const readPageText = cache(async (slug: string, locale: string) => {
  if (process.env.PORTFOLIO_MODE === "demo") return {};
  const client = publicClient();
  if (!client) return {};
  const {data} = await client.from("pages").select("page_translations(locale,content)").eq("slug",slug).maybeSingle();
  const rows = data?.page_translations ?? [];
  const selected = rows.find(row => row.locale === locale)?.content ?? {};
  return Object.fromEntries(Object.entries(selected).flatMap(([key, value]) => typeof value === "string" ? [[key, normalizeDisplayText(value)]] : [])) as Record<string,string>;
});

export const readSettings = cache(async () => {
  const client = process.env.PORTFOLIO_MODE === "demo" ? null : publicClient();
  const defaults = {email:"esanu.cristian@elev.cihcahul.md", phone:"+37376822760", github:"https://github.com/Cr1sN1ce", telegram:"https://t.me/N1ceChan", instagram:"https://www.instagram.com/cr1sn1ce/", linkedin:"", seoTitle:"Cr1s N1ce", seoDescription:"", portrait:"/brand/portrait.jpg"};
  if (!client) return {...defaults, socialLinks: []};
  const [links,{data}] = await Promise.all([client.from("studio_links").select("platform,label,url,visible,places").eq("visible",true).order("position"), client.from("site_settings").select("value,media_assets(id,url,object_path)").eq("key","site").maybeSingle()
    .overrideTypes<{value: Record<string,unknown>; media_assets: Asset|null}, {merge:false}>()]);
  const result = {...defaults};
  for (const key of Object.keys(defaults) as (keyof typeof defaults)[]) {
    const value = data?.value[key];
    if (key !== "portrait" && typeof value === "string") result[key] = key === "seoTitle" || key === "seoDescription" ? normalizeDisplayText(value) : value;
  }
  result.portrait = assetUrl(data?.media_assets ?? null) ?? defaults.portrait;
  return {...result, placements:parsePlacements(links.data), socialLinks: readSocialLinks(data?.value.socialLinks)};
});
