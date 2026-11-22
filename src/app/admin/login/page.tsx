import { login } from "../auth-actions";
import { supabaseConfig } from "@/lib/supabase/config";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default async function Login({searchParams}: PageProps<"/admin/login">) {
  const {error} = await searchParams;
  const ready = !!supabaseConfig() && !!process.env.PORTFOLIO_OWNER_ID;
  return <section className="admin-panel auth-panel"><h1>Вход владельца</h1>
    {error && <p role="alert">{error === "permissions" ? "У аккаунта нет прав владельца в базе." : "Вход не выполнен. Проверьте данные или повторите позже."}</p>}
    {ready ? <form className="admin-form" action={login}>
      <label className="field">Email<Input required name="email" type="email" autoComplete="username" /></label>
      <label className="field">Пароль<Input required name="password" type="password" autoComplete="current-password" /></label>
      <Button type="submit">Войти</Button>
    </form> : <p role="status">Подключение Supabase и аккаунт владельца ещё не настроены.</p>}
  </section>;
}
