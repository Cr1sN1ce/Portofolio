import { assetUrl } from "@/content/database";
import { assetHref } from "@/lib/urls";
import { z } from "zod";
import { requireOwner } from "@/lib/supabase/owner";
import { projectInput, type ProjectInput } from "@/lib/admin-schema";

export const emptyProject:ProjectInput = {
  slug:"", project_type:"desktop", lifecycle:"unknown", publication_status:"draft",
  featured:false, open_source:null, position:0, year:null, categories:[], technologies:[],
  translations:[{locale:"ro",title:"",summary:"",description:"",features:[],specifications:{}}],
  links:[], media:[],
};

export async function projectEditorData(id?: string) {
  const client = await requireOwner();
  if (id && !z.uuid().safeParse(id).success) return null;
  const [categories, assets, project, sync] = await Promise.all([
    client.from("categories").select("id,name").order("name"),
    client.from("media_assets").select("id,kind,alt,file_name,object_path,url").in("kind",["image","video"]).order("created_at",{ascending:false}),
    id ? client.from("projects").select("*,project_translations(*),project_categories(category_id),project_technologies(position,technologies(name)),project_links(kind,label,url,position),project_media(asset_id,position,cover)").eq("id",id).maybeSingle() : Promise.resolve({data:null,error:null}),
    id ? client.from("studio_sync").select("metadata").eq("project_id",id).maybeSingle():Promise.resolve({data:null}),
  ]);
  if (categories.error || assets.error || project.error) throw new Error("Не удалось загрузить редактор");
  if (id && !project.data) return null;
  const row = project.data;
  const initial = row ? projectInput.parse({
    ...row,
    categories:row.project_categories.map((item:{category_id:string})=>item.category_id),
    technologies:row.project_technologies.sort((a:{position:number},b:{position:number})=>a.position-b.position).map((item:{technologies:{name:string}})=>item.technologies.name),
    translations:row.project_translations,
    links:row.project_links.sort((a:{position:number},b:{position:number})=>a.position-b.position).map((item:{label:string|null})=>({...item,label:item.label ?? ""})),
    media:row.project_media.sort((a:{position:number},b:{position:number})=>a.position-b.position).map((item:{asset_id:string;cover:boolean})=>({id:item.asset_id,cover:item.cover})),
  }) : emptyProject;
  return {
    githubDescription:sync.data?.metadata?.info?.description as string|undefined,
    categories:categories.data,
    assets: assets.data.map(asset => ({
      id: asset.id, kind: asset.kind as "image" | "video",
      name: asset.file_name || asset.alt || asset.url || asset.object_path || asset.id,
      src: assetHref(assetUrl(asset), true),
    })),
    initial,
    expected:row?.updated_at as string | undefined,
  };
}
