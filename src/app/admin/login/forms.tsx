"use client";
import { useTranslations } from "next-intl";

import { useActionState } from "react";
import { login, emailLogin } from "../auth-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LoginForms({ otp }: { otp: boolean }) {
  const tr = useTranslations("forms");

  const [error, passwordAction, busy] = useActionState(login, "");
  const [message, emailAction, sending] = useActionState(emailLogin, "");
  return (
    <>
      <form className="admin-form" action={passwordAction}>
        <label className="field">
          Email
          <Input required name="email" type="email" autoComplete="username" />
        </label>
        <label className="field">
          {tr("m28")}
          <Input required name="password" type="password" autoComplete="current-password" />
        </label>
        <Button type="submit" disabled={busy}>
          {tr("m29")}
        </Button>
        {error && <p role="alert">{error}</p>}
      </form>
      {otp && (
        <details>
          <summary>{tr("m30")}</summary>
          <form className="admin-form" action={emailAction}>
            <label className="field">
              Email
              <Input required name="address" type="email" autoComplete="username" />
            </label>
            <Button type="submit" name="intent" value="send" disabled={sending}>
              {tr("m31")}
            </Button>
            <label className="field">
              {tr("m32")}
              <Input name="token" inputMode="numeric" autoComplete="one-time-code" />
            </label>
            <Button type="submit" name="intent" value="verify" disabled={sending}>
              {tr("m33")}
            </Button>
            {message && <p role="status">{message}</p>}
          </form>
        </details>
      )}
    </>
  );
}
