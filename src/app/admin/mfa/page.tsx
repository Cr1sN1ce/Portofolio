import { getFormText } from "@/app/admin/form-messages";
import { redirect } from "next/navigation";
import { ownerSession } from "@/lib/supabase/owner";
import { Mfa } from "@/components/admin/mfa";
import { logout } from "../auth-actions";
import { Button } from "@/components/ui/button";

export default async function MfaPage({ searchParams }: PageProps<"/admin/mfa">) {
  const tr = await getFormText();

  const session = await ownerSession();
  if (!session) redirect("/");
  if (session.aal === "aal2") redirect("/studio");
  const [result, query] = await Promise.all([session.client.auth.mfa.listFactors(), searchParams]);
  return (
    <section className="admin-panel auth-panel">
      <h1>{tr("m36")}</h1>
      {result.error ? (
        <p role="alert">{tr("m37")}</p>
      ) : (
        <Mfa
          factors={result.data.totp.map((f) => ({ id: f.id, name: f.friendly_name ?? "TOTP" }))}
          error={!!query.error}
        />
      )}
      <form action={logout}>
        <Button variant="outline" type="submit">
          {tr("m38")}
        </Button>
      </form>
    </section>
  );
}
