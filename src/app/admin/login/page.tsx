import {ownerId} from "@/lib/supabase/identity";
import { supabaseConfig } from "@/lib/supabase/config";
import { LoginForms } from "./forms";

export default function Login() {
  const ready = !!supabaseConfig() && !!ownerId();
  return <section className="admin-panel auth-panel"><h1>Вход владельца</h1>
    {ready ? <LoginForms otp={!!process.env.OWNER_LOGIN_EMAIL}/> : <p role="status">Вход недоступен.</p>}
  </section>;
}
