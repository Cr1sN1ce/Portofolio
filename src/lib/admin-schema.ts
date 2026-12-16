import {hideableSections,localProjectContentFields,projectContentSchema} from "./project-content";
import {projectLayouts} from "./project-experience";
import {validLink} from "./studio-links";
import {z} from "zod";
import {safeUrl} from "./urls";

export const locales = ["ro","en","ru"] as const;
export const types = ["desktop","web","design","mobile","developer-tools","experiments"] as const;
export const lifecycles = ["unknown","planned","active","completed","archived"] as const;
export const linkKinds = ["website","github","figma","documentation","download","external","releases","changelog","gallery","telegram","github-releases","demo"] as const;
export const webUrl = z.string().trim().max(2048).refine(value => !!safeUrl(value), "Укажите HTTP(S) ссылку");
export const slug = z.string().trim().max(100).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const short = z.string().trim().min(1).max(200);
const distinct = (items: unknown[]) => items.length === new Set(items).size;
export const projectInput = z.object({
  slug, project_type:z.enum(types), lifecycle:z.enum(lifecycles),
  publication_status:z.enum(["draft","published"]),
  featured:z.boolean(), open_source:z.boolean().nullable(),
  position:z.number().int().min(0).max(100000), year:z.number().int().min(1900).max(2200).nullable(),
  categories:z.array(z.uuid()).min(1).max(12).refine(distinct),
  technologies:z.array(short).max(40).refine(distinct),
  translations:z.array(z.object({
    locale:z.enum(locales), title:z.string().trim().max(200), summary:z.string().trim().max(600), description:z.string().trim().max(50000),
    features:z.array(short).max(50),
    specifications:z.record(short,z.string().trim().max(1000)).refine(value => Object.keys(value).length <= 50),
    localized:projectContentSchema.extend({
      seoTitle:z.string().max(200).optional(), seoDescription:z.string().max(600).optional(),
      tags:z.array(short).max(30).optional(), linkLabels:z.record(short,z.string().max(200)).optional(),
      mediaAlt:z.record(z.uuid(),z.string().max(300)).optional(), mediaCaptions:z.record(z.uuid(),z.string().max(4000)).optional(),
      releaseNotes:z.record(short,z.string().max(20000)).optional(),
      layout:z.enum([...projectLayouts,""]).optional(),feedbackEnabled:z.boolean().optional(),
      hiddenSections:z.array(z.enum(hideableSections)).max(hideableSections.length).refine(distinct).optional(),
      issueUrl:z.union([z.literal(""),webUrl.refine(value=>value.startsWith("https://"))]).optional(),
      installation:z.string().trim().max(12000).optional(),roadmap:z.string().trim().max(12000).optional(),
      faq:z.record(short,z.string().trim().max(2000)).refine(value=>Object.keys(value).length<=20).optional(),
      logoMediaId:z.union([z.uuid(),z.literal("")]).optional(),
    }).optional(),
  })).min(1).max(3).refine(items => distinct(items.map(item=>item.locale))),
  links:z.array(z.object({kind:z.enum(linkKinds), label:z.string().trim().max(100), url:webUrl}).refine(item=>validLink(item.kind,item.url),"Проверьте домен ссылки")).max(20),
  media:z.array(z.object({id:z.uuid(),cover:z.boolean()})).max(13)
    .refine(items => distinct(items.map(item=>item.id)) && items.filter(item=>item.cover).length <= 1),
});
// This schema is only for restoring an incomplete, local form. Writes use projectInput.
export const localDraft = projectInput.extend({
  publication_status:z.literal("draft"),
  slug:z.string().max(100),
  categories:z.array(z.uuid()).max(12),
  translations:z.array(projectInput.shape.translations.element.extend({
    localized:projectInput.shape.translations.element.shape.localized.unwrap().extend({
      ...localProjectContentFields,
      // Early RC2 drafts stored an unchecked checkbox group as false.
      hiddenSections:z.preprocess(value=>value===false ? [] : value,
        projectInput.shape.translations.element.shape.localized.unwrap().shape.hiddenSections),
    }).optional(),
  })).min(1).max(3).refine(items => distinct(items.map(item=>item.locale))),
  links:z.array(z.object({kind:z.enum(linkKinds),label:z.string().max(100),url:z.string().max(2048)})).max(20)
});
export type ProjectInput = z.infer<typeof projectInput>;

export const releaseAsset = z.object({
  distribution:z.enum(["installer","portable","archive","package","source","other"]).nullish(),
  os:z.enum(["windows","linux","macos","android","cross","other"]),
  architecture:short,
  format:short,
  asset_id:z.uuid().nullable(),
  url:webUrl.nullable(),
  external_verified:z.boolean(),
  publication_status:z.enum(["draft","published"]).default("published"),
  portable:z.boolean().default(false),
  signature_info:z.string().trim().max(300).nullable().default(null),
  bytes:z.number().int().positive().max(Number.MAX_SAFE_INTEGER).nullable(),
  sha256:z.string().regex(/^[0-9a-f]{64}$/).nullable(),
}).refine(asset => asset.asset_id ? asset.url === null : !!asset.url && !!asset.bytes && !!asset.sha256);
export const releaseInput = z.object({
  title:z.string().trim().max(200).optional(),requirements:z.string().max(4000).optional(),
  recommended:z.boolean().optional(),archived:z.boolean().optional(),
  github_url:z.string().max(2048).refine(v=>!v||(/^https:\/\/github\.com\/[\w-]+\/[\w.-]+\/releases(\/.*)?$/.test(v)&&!!safeUrl(v))).nullish(),
  project_id:z.uuid(),version:short,channel:z.enum(["stable","beta","alpha","rc"]),publication_status:z.enum(["draft","published"]).default("published"),released_on:z.iso.date(),
  notes:z.string().trim().max(20000),notes_locale:z.enum(locales).nullable().default(null),assets:z.array(releaseAsset).max(24),
});
export type ReleaseInput = z.infer<typeof releaseInput>;
