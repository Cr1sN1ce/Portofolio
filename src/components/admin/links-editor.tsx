"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { placement, type Placement } from "@/lib/placements";
import { saveLinks } from "@/app/admin/manage";
import { toast } from "sonner";
export function LinksEditor({ initial }: { initial: Placement[] }) {
  const tr = useTranslations("forms");

  const [rows, set] = useState(initial),
    [busy, lock] = useState(false);
  function change(i: number, p: Partial<Placement>) {
    set(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  }
  function move(i: number, to: number) {
    if (!Number.isInteger(i) || i < 0 || i >= rows.length || to < 0 || to >= rows.length) return;
    const list = [...rows];
    list.splice(to, 0, ...list.splice(i, 1));
    set(list);
  }
  return (
    <fieldset className="grid gap-3" disabled={busy}>
      {rows.map((r, i) => (
        <article
          key={i}
          className="sheet grid gap-3"
          draggable
          onDragStart={(e) => e.dataTransfer.setData("application/x-studio", String(i))}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            move(parseInt(e.dataTransfer.getData("application/x-studio")), i);
          }}
        >
          <div className="admin-grid">
            <select
              aria-label={tr("m212")}
              value={r.platform}
              onChange={(e) => change(i, { platform: e.target.value as Placement["platform"] })}
            >
              {["github", "telegram", "linkedin", "website", "email", "documentation", "other"].map((k, j) => (
                <option value={k} key={k}>
                  {["GitHub", "Telegram", "LinkedIn", tr("m47"), "Email", tr("m213"), tr("m214")][j]}
                </option>
              ))}
            </select>
            <input
              aria-label={tr("m215")}
              placeholder={tr("m215")}
              value={r.label}
              onChange={(e) => change(i, { label: e.target.value })}
            />
            <input
              aria-label={tr("m143")}
              placeholder={tr("m143")}
              value={r.url}
              onChange={(e) => change(i, { url: e.target.value })}
            />
          </div>
          {!placement.safeParse(r).success && <span role="alert">{tr("m216")}</span>}
          <div className="actions">
            {(["home", "contact", "footer"] as const).map((k, j) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={r.places.includes(k)}
                  onChange={(e) =>
                    change(i, { places: e.target.checked ? [...r.places, k] : r.places.filter((p) => p !== k) })
                  }
                />{" "}
                {[tr("m133"), tr("m135"), tr("m217")][j]}
              </label>
            ))}
            <label>
              <input
                type="checkbox"
                checked={r.visible}
                onChange={(e) => change(i, { visible: e.target.checked })}
              />{" "}
              {tr("m218")}
            </label>
            <Button variant="outline" disabled={!i} onClick={() => move(i, i - 1)}>
              {tr("m219")}
            </Button>
            <Button variant="outline" disabled={i === rows.length - 1} onClick={() => move(i, i + 1)}>
              {tr("m220")}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                if (confirm(tr("m221"))) set(rows.filter((_, j) => j !== i));
              }}
            >
              {tr("m222")}
            </Button>
          </div>
        </article>
      ))}
      <div className="actions">
        <Button
          disabled={rows.length >= 24}
          variant="outline"
          onClick={() =>
            set([...rows, { label: "", platform: "website", url: "", places: ["contact"], visible: false }])
          }
        >
          {tr("m111")}
        </Button>
        <Button
          disabled={rows.some((r) => !placement.safeParse(r).success)}
          onClick={async () => {
            lock(true);
            try {
              if (await saveLinks(rows)) toast.success(tr("m223"));
              else toast.error(tr("m224"));
            } finally {
              lock(false);
            }
          }}
        >
          {tr("m74")}
        </Button>
      </div>
    </fieldset>
  );
}
