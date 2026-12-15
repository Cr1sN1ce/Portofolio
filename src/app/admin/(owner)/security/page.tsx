import {requireOwner} from "@/lib/supabase/owner";
import Link from "next/link";
import {Button} from "@/components/ui/button";
import {logout} from "../../auth-actions";

const date=(d:string)=>new Date(d).toLocaleString("ru",{timeZone:"Europe/Chisinau"});
export default async function Page(){
 const client=await requireOwner();



 const {data:{user}}=await client.auth.getUser();
return <section className="admin-panel"><h1>Безопасность</h1><dl className="sheet grid gap-3"><dt>Уровень текущей сессии</dt><dd>AAL2 · идентификатор владельца проверен</dd><dt>Подтверждённые факторы TOTP</dt><dd>{user?.factors?.filter(f=>f.factor_type==="totp"&&f.status==="verified").length??"—"}</dd><dt>Последний вход</dt><dd>{user?.last_sign_in_at?date(user.last_sign_in_at):"—"}</dd><dt>Методы входа</dt><dd>Пароль или письмо, затем TOTP</dd><dt>Окружение</dt><dd>{process.env.VERCEL_ENV||"local"}</dd></dl><form action={logout}><Button type="submit">Завершить сеанс</Button></form><Link href="/studio/activity">Журнал действий →</Link></section>
}
