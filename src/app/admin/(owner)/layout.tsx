import Link from "next/link";
import { requireOwner } from "@/lib/supabase/owner";
import { logout } from "../auth-actions";
import { Button } from "@/components/ui/button";

const sections = [["","Обзор"],["/projects","Проекты"],["/media","Медиа"],["/releases","Релизы"],["/pages","Страницы"],["/cv","Резюме"],["/settings","Настройки"]];

export default async function OwnerLayout({children}: {children:React.ReactNode}) {
  await requireOwner();
  return <><nav className="admin-nav" aria-label="Панель управления">
    {sections.map(([url,title]) => <Link className="site-button secondary" key={url} href={`/studio${url}`}>{title}</Link>)}
    <form action={logout}><Button type="submit" variant="outline">Выйти</Button></form>
  </nav>{children}</>;
}
