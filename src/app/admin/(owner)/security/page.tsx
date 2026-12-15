import { getFormText } from "@/app/admin/form-messages";
import { requireOwner } from "@/lib/supabase/owner";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { StudioLogout } from "@/components/admin/studio-logout";
import { preferences } from "../../preferences";

export default async function Page() {
  const tr = await getFormText();
  const { locale } = await preferences();
  const date = (d: string) => new Date(d).toLocaleString(locale, { timeZone: "Europe/Chisinau" });

  const client = await requireOwner();

  const {
    data: { user },
  } = await client.auth.getUser();
  const claims = (await client.auth.getClaims()).data?.claims;
  const methods = claims?.amr
    ?.map((a) => (typeof a === "string" ? a : a.method))
    .filter((m) => ["password", "otp", "magiclink", "totp", "mfa/totp"].includes(m));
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
        <dt>{tr("authMethods")}</dt>
        <dd>{methods?.join(" + ") || "—"}</dd>
        <dt>{tr("tokenExpiry")}</dt>
        <dd>{claims?.exp ? date(new Date(claims.exp * 1000).toISOString()) : "—"}</dd>
        <dt>{tr("m159")}</dt>
        <dd>{tr("m160")}</dd>
        <dt>{tr("m161")}</dt>
        <dd>{process.env.VERCEL_ENV || "local"}</dd>
      </dl>
      <StudioLogout>
        <Button type="submit">{tr("m162")}</Button>
      </StudioLogout>
      <Link href="/studio/activity">{tr("m163")}</Link>
    </section>
  );
}
