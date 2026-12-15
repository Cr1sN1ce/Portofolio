import { requireOwner } from "@/lib/supabase/owner";

import { Button } from "@/components/ui/button";
import Link from "next/link";
import { deleteMessage, updateMessageStatus } from "../content-actions";

const inboxLabels = {new: "Новые", read: "Прочитанные", archived: "Архив"} as const;

export default async function Admin({searchParams}:PageProps<"/admin">) {
  const client = await requireOwner();
  const query = await searchParams;
  const status = query.inbox === "archived" || query.inbox === "read" ? query.inbox : "new";
  const [projects, media, audit, inbox, stats] = await Promise.all([
    client.from("projects").select("id",{count:"exact",head:true}),
    client.from("media_assets").select("id",{count:"exact",head:true}),
    client.from("audit_events").select("id,entity,operation,created_at").order("created_at",{ascending:false}).limit(12),
    client.from("contact_messages").select("id,name,email,body,received_at").eq("status",status).order("received_at",{ascending:false}).limit(50),
    client.rpc("studio_stats"),
  ]);
  if (projects.error || media.error || audit.error || inbox.error) throw new Error("Не удалось загрузить обзор");
  return <section className="admin-panel"><h1>Обзор</h1><div className="actions">{[["projects/new","Новый проект"],["releases","Новый релиз"],["media","Загрузить медиа"],["cv","Обновить резюме"],["updates","Создать новость"],["links","Ссылки"]].map(([href,label])=><Link className="site-button secondary" key={href} href={"/studio/"+href}>{label}</Link>)}</div>
    <div className="metrics">{[["Проекты",projects.count],["Опубликованы",stats.data?.published],["Черновики",stats.data?.draft],["Архив",stats.data?.archived],["Релизы",stats.data?.releases],["Медиа",media.count],["R2 · МиБ",stats.data?(stats.data.bytes/1048576).toFixed(1):null],["В процессе",stats.data?.pending]].map(([name,n])=><div className="metric" key={name}><span>{name}</span><b>{n??"—"}</b></div>)}</div>
    <h2>Последние изменения</h2>
    <ul className="feed sheet">{audit.data.map(row => <li key={row.id}><time dateTime={row.created_at}>{new Intl.DateTimeFormat("ru", {dateStyle:"short",timeStyle:"short",timeZone:"Europe/Chisinau"}).format(new Date(row.created_at))}</time><b>{row.entity}</b><span className="sub">{row.operation}</span></li>)}</ul>
    <h2 id="inbox">Входящие сообщения</h2>
    <nav className="actions" aria-label="Статус сообщений">
      {Object.entries(inboxLabels).map(([key,label]) => <Link className="site-button secondary" aria-current={key === status ? "page" : undefined} key={key} href={`/studio?inbox=${key}`}>{label}</Link>)}
    </nav>
    {query.inboxError && <p role="alert">Изменение сообщения не сохранено.</p>}
    {!inbox.data.length && <p>Входящих сообщений пока нет.</p>}
    {inbox.data.map(message=><details className="admin-editor-row" key={message.id}>
      <summary>{message.name} · {message.received_at.slice(0,10)}</summary>
      <p>{message.email}</p><p className="prose-text">{message.body}</p>
      <form className="actions" action={updateMessageStatus.bind(null,message.id)}>
        {status !== "read" && <Button type="submit" name="status" value="read" variant="outline">Прочитано</Button>}
        {status !== "new" && <Button type="submit" name="status" value="new" variant="outline">Отметить новым</Button>}
        {status !== "archived" && <Button type="submit" name="status" value="archived" variant="outline">В архив</Button>}
      </form>
      {status === "archived" && <details><summary>Удалить сообщение</summary>
        <form action={deleteMessage.bind(null,message.id)}><input type="hidden" name="confirm" value="delete" /><Button type="submit" variant="destructive">Подтвердить удаление</Button></form>
      </details>}
    </details>)}
  </section>;
}
