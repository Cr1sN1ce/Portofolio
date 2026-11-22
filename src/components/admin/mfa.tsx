"use client";

import { useState, useTransition } from "react";
import { enrollTotp, verifyTotp } from "@/app/admin/auth-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function Mfa({factors, error}: {factors:{id:string;name:string}[]; error:boolean}) {
  const [setup,setSetup] = useState<Awaited<ReturnType<typeof enrollTotp>>>({});
  const [pending,start] = useTransition();
  return <div className="admin-form">
    {error && <p role="alert">Код не принят. Проверьте код в приложении.</p>}
    {setup.error && <p role="alert">{setup.error}</p>}
    {!factors.length && !setup.id && <Button disabled={pending} onClick={() => start(async () => setSetup(await enrollTotp()))}>Подключить приложение TOTP</Button>}
    {setup.secret && <p>Добавьте этот ключ в приложение-аутентификатор <code>{setup.secret}</code></p>}
    {(factors.length > 0 || setup.id) && <form className="admin-form" action={verifyTotp}>
      {factors.length ? <label className="field">Устройство<select name="factor">{factors.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label> : <input type="hidden" name="factor" value={setup.id} />}
      <label className="field">Код TOTP<Input name="code" required pattern="[0-9]{6}" maxLength={6} inputMode="numeric" autoComplete="one-time-code" /></label>
      <Button type="submit">Подтвердить</Button>
    </form>}
  </div>;
}
