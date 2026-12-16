import {z} from "zod";
import {safeUrl} from "./urls";

export const featureIcons = ["sparkles","shield","code","zap","layers","globe"] as const;
export const guidePlatforms = ["windows","linux","macos","android","cross","other"] as const;
export const roadmapStatuses = ["planned","in-progress","done"] as const;
export const extensionStoreKeys = ["chrome","firefox","edge","opera","safari"] as const;
// Overview stays visible. Release/feedback can be moved; their availability is managed by published
// releases and the feedback toggle, respectively.
export const contentSections = ["features","gallery","releases","installation","requirements","roadmap","faq","feedback"] as const;
export const hideableSections = ["features","gallery","installation","requirements","roadmap","faq"] as const;

export const extensionStores = {
  chrome: {label:"Chrome Web Store", pattern:/^\/detail\/(?:[^/]+\/)?[a-p]{32}\/?$/, origin:"https://chromewebstore.google.com"},
  firefox:{label:"Firefox Add-ons", pattern:/^\/(?:[a-z][a-z-]*\/)?firefox\/addon\/[a-z0-9_-]+\/?$/i, origin:"https://addons.mozilla.org"},
  edge:{label:"Microsoft Edge Add-ons", pattern:/^\/addons\/detail\/(?:[^/]+\/)?[a-p]{32}\/?$/, origin:"https://microsoftedge.microsoft.com"},
  opera:{label:"Opera Add-ons", pattern:/^\/(?:[a-z][a-z-]*\/)?extensions\/details\/[a-z0-9_-]+\/?$/i, origin:"https://addons.opera.com"},
  safari:{label:"Mac App Store", pattern:/^\/(?:[a-z]{2}\/)?app\/(?:[^/]+\/)?id\d+\/?$/i, origin:"https://apps.apple.com"},
} as const;

export function extensionStoreUrl(store: keyof typeof extensionStores, value:unknown) {
  const href=typeof value==="string" && safeUrl(value);
  if (!href) return;
  const url=new URL(href);
  const {origin,pattern}=extensionStores[store];
  if (url.origin!==origin || !pattern.test(url.pathname)) return;
  // Only canonical store destinations; do not carry unreviewed redirect parameters.
  return url.origin+url.pathname;
}

const blank = z.string().trim().max(2048);
const featureLink=blank.refine(value=>!value||safeUrl(value)?.startsWith("https://"),"Use an HTTPS link");
export const structuredFeatureSchema=z.object({
  title:z.string().trim().min(1).max(180),description:z.string().trim().max(1200),
  icon:z.enum(featureIcons),url:featureLink,visible:z.boolean(),
});
export const guideSchema=z.object({
  platform:z.enum(guidePlatforms),body:z.string().trim().min(1).max(5000),
});
export const roadmapEntrySchema=z.object({
  title:z.string().trim().min(1).max(180),description:z.string().trim().max(1200),
  status:z.enum(roadmapStatuses),targetVersion:z.string().trim().max(40),
});
export const sectionOrderSchema=z.array(z.enum(contentSections)).max(contentSections.length).refine(v=>new Set(v).size===v.length);
export const projectContentSchema=z.object({
  keyFeatures:z.array(structuredFeatureSchema).max(20).optional(),
  installationGuides:z.array(guideSchema).max(guidePlatforms.length).refine(v=>new Set(v.map(i=>i.platform)).size===v.length).optional(),
  roadmapEntries:z.array(roadmapEntrySchema).max(24).optional(),
  sectionOrder:sectionOrderSchema.optional(),
  extensionStores:z.partialRecord(z.enum(extensionStoreKeys),blank).superRefine((values,ctx)=>{
    for(const store of extensionStoreKeys) if(values[store] && !extensionStoreUrl(store,values[store]))
      ctx.addIssue({code:"custom",path:[store],message:"Use this store’s official listing URL"});
  }).optional(),
});
// Session recovery may contain an unfinished row; the write schema above remains strict.
export const localProjectContentFields = {
  keyFeatures:z.array(structuredFeatureSchema.extend({title:z.string().max(180),url:blank})).max(20).optional(),
  installationGuides:z.array(guideSchema.extend({body:z.string().max(5000)})).max(guidePlatforms.length).optional(),
  roadmapEntries:z.array(roadmapEntrySchema.extend({title:z.string().max(180)})).max(24).optional(),
  extensionStores:z.partialRecord(z.enum(extensionStoreKeys),blank).optional(),
};
export type ProjectStructuredContent=z.infer<typeof projectContentSchema>;

export function orderProjectSections<T extends {id:string}>(sections:T[], order:readonly string[] = []):T[] {
  const preferred=["overview",...order.filter(id=>contentSections.some(section=>section===id))];
  const rank=(id:string)=>{const i=preferred.indexOf(id);return i<0?Infinity:i;};
  return [...sections].sort((a,b)=>rank(a.id)-rank(b.id));
}

export function moveProjectItem<T>(items:readonly T[],from:number,to:number):T[] {
  const copy=[...items];
  if(from<0 || from>=copy.length || to<0 || to>=copy.length || to===from) return copy;
  copy.splice(to,0,copy.splice(from,1)[0]!);
  return copy;
}
