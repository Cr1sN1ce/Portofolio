"use client";
import { useTranslations } from "next-intl";

import { useState, useTransition } from "react";
import { enrollTotp, verifyTotp } from "@/app/admin/auth-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function Mfa({ factors, error }: { factors: { id: string; name: string }[]; error: boolean }) {
  const tr = useTranslations("forms");

  const [setup, setSetup] = useState<Awaited<ReturnType<typeof enrollTotp>>>({});
  const [pending, start] = useTransition();
  return (
    <div className="admin-form">
      {error && <p role="alert">{tr("m241")}</p>}
      {setup.error && <p role="alert">{setup.error}</p>}
      {!factors.length && !setup.id && (
        <Button disabled={pending} onClick={() => start(async () => setSetup(await enrollTotp()))}>
          {tr("m242")}
        </Button>
      )}
      {setup.secret && (
        <p>
          {tr("m243")} <code>{setup.secret}</code>
        </p>
      )}
      {(factors.length > 0 || setup.id) && (
        <form className="admin-form" action={verifyTotp}>
          {factors.length ? (
            <label className="field">
              {tr("m244")}
              <select name="factor">
                {factors.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <input type="hidden" name="factor" value={setup.id} />
          )}
          <label className="field">
            {tr("m245")}
            <Input
              name="code"
              required
              pattern="[0-9]{6}"
              maxLength={6}
              inputMode="numeric"
              autoComplete="one-time-code"
            />
          </label>
          <Button type="submit">{tr("m77")}</Button>
        </form>
      )}
    </div>
  );
}
