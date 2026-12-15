import {requireOwner} from "@/lib/supabase/owner";
import {LinksEditor} from "@/components/admin/links-editor";
import {parsePlacements} from "@/lib/placements";
import Link from "next/link";
export default async function Links(){
 const db=await requireOwner();
 const {data,error}=await db.from("studio_links").select("*").order("position");
 const rows=parsePlacements(data);
 if(error||rows.length!==data?.length)throw Error("Не удалось прочитать ссылки");
 return <section className="admin-panel"><h1>Ссылки</h1><p>Здесь настраиваются дополнительные ссылки по разделам. Основные контакты остаются в <Link className="underline" href="/studio/settings">настройках</Link>.</p><LinksEditor initial={rows}/></section>
}
