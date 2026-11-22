import { legacyProjects } from "@/content/data";
import { publicClient } from "@/lib/supabase/public";
import { localPath } from "@/lib/seo";
import { routing } from "@/i18n/routing";

export async function GET(request: Request) {
  const url=new URL(request.url);
  const id=url.searchParams.get("id");
  if (!id || !/^[a-z0-9-]{1,100}$/.test(id)) return new Response("Project not found",{status:404});
  const requested=url.searchParams.get("lang");
  const locale=routing.locales.find(value=>value===requested) ?? routing.defaultLocale;
  let slug: string | undefined;
  if (process.env.PORTFOLIO_MODE === "demo") {
    slug=legacyProjects.find(p=>p.legacy_id===id)?.slug;
  } else {
    const client=publicClient(false);
    if (!client) return new Response("Catalog unavailable",{status:503});
    const {data,error}=await client.from("redirects").select("projects!inner(slug)").eq("legacy_id",id).maybeSingle().overrideTypes<{projects:{slug:string}},{merge:false}>();
    if (error) return new Response("Catalog unavailable",{status:503});
    slug=data?.projects.slug;
  }
  if (!slug) return new Response("Project not found",{status:404});
  return new Response(null,{status:308,headers:{Location:localPath(locale,`/projects/${slug}`),"Cache-Control":"no-store"}});
}
