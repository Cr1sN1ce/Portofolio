import { getFormText } from "@/app/admin/form-messages";
import { requireOwner } from "@/lib/supabase/owner";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { logout } from "../../auth-actions";

const date = (d: string) => new Date(d).toLocaleString("ru", { timeZone: "Europe/Chisinau" });
export default async function Page() {
  const tr = await getFormText();

  const client = await requireOwner();

  const {
    data: { user },
  } = await client.auth.getUser();
  return (
    <section className="admin-panel">
      <h1>{tr("m154")}</h1>
      <dl className="sheet grid gap-3">
        <dt>{tr("m155")}</dt>
        <dd>{tr("m156")}</dd>
        <dt>{tr("m157")}</dt>
        <dd>{user?.factors?.filter((f) => f.factor_type === "totp" && f.status === "verified").length ?? "—"}</dd>
        <dt>{tr("m158")}</dt>
        <dd>{user?.last_sign_in_at ? date(user.last_sign_in_at) : "—"}</dd>
        <dt>{tr("m159")}</dt>
        <dd>{tr("m160")}</dd>
        <dt>{tr("m161")}</dt>
        <dd>{process.env.VERCEL_ENV || "local"}</dd>
      </dl>
      <form action={logout}>
        <Button type="submit">{tr("m162")}</Button>
      </form>
      <Link href="/studio/activity">{tr("m163")}</Link>
    </section>
  );
}
