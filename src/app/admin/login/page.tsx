import { getFormText } from "@/app/admin/form-messages";
import { ownerId } from "@/lib/supabase/identity";
import { supabaseConfig } from "@/lib/supabase/config";
import { LoginForms } from "./forms";

export default async function Login() {
  const tr = await getFormText();

  const ready = !!supabaseConfig() && !!ownerId();
  return (
    <section className="admin-panel auth-panel">
      <h1>{tr("m34")}</h1>
      {ready ? <LoginForms otp={!!process.env.OWNER_LOGIN_EMAIL} /> : <p role="status">{tr("m35")}</p>}
    </section>
  );
}
