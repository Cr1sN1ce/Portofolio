import {requireOwner} from "@/lib/supabase/owner";
import {readAlerts} from "../../manage";
import {Button} from "@/components/ui/button";
import Link from "next/link";
export default async function Alerts({searchParams}:PageProps<"/admin/notifications">){
 const db=await requireOwner(),q=await searchParams;
 let list=db.from("studio_alerts").select("*").order("created_at",{ascending:false}).limit(60);
 if(q.unread)list=list.eq("seen",false);
 const {data}=await list;
 return <section className="admin-panel"><h1>Уведомления</h1><div className="actions"><Link href="/studio/notifications">Все</Link><Link href="/studio/notifications?unread=1">Непрочитанные</Link><Link href="/studio#inbox">Входящие</Link><form action={readAlerts}><Button name="mark" value="all">Прочитать все</Button></form></div>
 {!data?.length&&<p>Нет уведомлений.</p>}
 {data?.map(a=><article key={a.id} className="sheet actions"><time>{a.created_at.slice(0,16)}</time><Link href={a.topic==="draft"?"/studio/projects/"+a.entity:"/studio/"+a.topic}>{a.topic==="draft"?"Незавершённый проект":a.topic==="github"?"Версия GitHub изменилась":"Проверьте отправку Telegram"}</Link>{!a.seen&&<form action={readAlerts}><Button variant="outline" name="mark" value={a.id}>Прочитано</Button></form>}</article>)}</section>
}
