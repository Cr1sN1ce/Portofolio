import { redirect } from "next/navigation";
import { ownerSession } from "@/lib/supabase/owner";
import { Mfa } from "@/components/admin/mfa";
import { logout } from "../auth-actions";
import { Button } from "@/components/ui/button";

export default async function MfaPage({searchParams}:PageProps<"/admin/mfa">) {
  const session = await ownerSession();
  if (!session) redirect("/admin/login");
  if (session.aal === "aal2") redirect("/admin");
  const [result, query] = await Promise.all([session.client.auth.mfa.listFactors(), searchParams]);
  return <section className="admin-panel auth-panel"><h1>Двухфакторная проверка</h1>
    {result.error ? <p role="alert">Не удалось получить список устройств.</p> : <Mfa factors={result.data.totp.map(f => ({id:f.id,name:f.friendly_name ?? "TOTP"}))} error={!!query.error} />}
    <form action={logout}><Button variant="outline" type="submit">Выйти</Button></form>
  </section>;
}
