"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
export function CopyRelease({ id, sha }: { id: string; sha: string | null }) {
  const tr = useTranslations("forms");
  const [status, setStatus] = useState("");
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setStatus(tr("copied"));
    } catch {
      setStatus(value);
    }
  }
  return (
    <div className="actions">
      <button
        type="button"
        className="site-button secondary"
        onClick={() => copy(new URL("/downloads/" + id, location.origin).href)}
      >
        {tr("copyUrl")}
      </button>
      {sha && (
        <button type="button" className="site-button secondary" onClick={() => copy(sha)}>
          {tr("copyHash")}
        </button>
      )}
      <output style={{ overflowWrap: "anywhere" }}>{status}</output>
    </div>
  );
}
