"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";

const presets = [
  ["H2", "## ", ""],
  ["B", "**", "**"],
  ["I", "_", "_"],
  ["•", "- ", ""],
  ["1.", "1. ", ""],
  ["❝", "> ", ""],
  ["< >", "```\n", "\n```"],
  ["↗", "[", "](https://)"],
] as const;
export function MarkdownButtons({ id, change }: { id: string; change: (text: string) => void }) {
  function apply(left: string, right: string) {
    const field = document.getElementById(id);
    if (!(field instanceof HTMLTextAreaElement)) return;
    const value = field.value,
      prefix = value.startsWith("md:\n") ? "" : "md:\n";
    const start = Math.max(field.selectionStart, prefix ? 0 : 4),
      end = Math.max(start, field.selectionEnd);
    const block = left.endsWith(" ") || left.startsWith("```");
    const before = value.slice(0, start);
    const pad = block && before && !before.endsWith("\n") ? "\n" : "";
    const a = prefix + before + pad + left;
    change(a + value.slice(start, end) + right + value.slice(end));
    field.focus();
    field.setSelectionRange(a.length, a.length + end - start);
  }
  return (
    <div className="actions" role="group" aria-label="Markdown">
      {presets.map(([label, left, right]) => (
        <button className="site-button secondary" key={label} type="button" onClick={() => apply(left, right)}>
          {label}
        </button>
      ))}
    </div>
  );
}

const specs = {
  ru: [
    "ОС",
    "CPU минимум",
    "CPU рекомендуется",
    "RAM минимум",
    "RAM рекомендуется",
    "Место на диске",
    "Графика",
    "Архитектура",
    "Зависимости",
    "Интернет",
    "Установка",
    "Примечания",
  ],
  en: [
    "OS",
    "Minimum CPU",
    "Recommended CPU",
    "Minimum RAM",
    "Recommended RAM",
    "Disk space",
    "Graphics",
    "Architecture",
    "Dependencies",
    "Internet",
    "Installation",
    "Notes",
  ],
  ro: [
    "Sistem de operare",
    "CPU minim",
    "CPU recomandat",
    "RAM minim",
    "RAM recomandat",
    "Spațiu pe disc",
    "Grafică",
    "Arhitectură",
    "Dependențe",
    "Internet",
    "Instalare",
    "Note",
  ],
};
export function SpecEditor({
  locale,
  initial,
  change,
}: {
  locale: keyof typeof specs;
  initial: Record<string, string>;
  change: (data: Record<string, string>) => void;
}) {
  const tr = useTranslations("forms");
  const [os, setOS] = useState("Windows"),
    [version, setVersion] = useState("");
  const [rows, setRows] = useState(() =>
    Object.entries(initial)
      .map(([k, v]) => k + "=" + v)
      .join("\n"),
  );
  const entries = Object.fromEntries(
    rows
      .split("\n")
      .filter((x) => x.trim())
      .map((row) => {
        const [key, ...rest] = row.split("=");
        return [key.trim(), rest.join("=")];
      }),
  );
  function update(next: string) {
    setRows(next);
    change(
      Object.fromEntries(
        next
          .split("\n")
          .filter((x) => x.trim())
          .map((row) => {
            const [k, ...v] = row.split("=");
            return [k.trim(), v.join("=").trim()];
          }),
      ),
    );
  }
  return (
    <>
      <div className="actions">
        <select aria-label="OS" value={os} onChange={(e) => setOS(e.target.value)}>
          {["Windows", "macOS", "Linux", "Android", "iOS", "Web"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <label>
          {tr("m340")}{" "}
          <input
            placeholder="v1.0"
            maxLength={32}
            value={version}
            onChange={(e) => setVersion(e.target.value.replace(/[^\w.-]/g, ""))}
          />
        </label>
      </div>
      <div className="admin-grid">
        {specs[locale].map((label) => {
          const key = os + (version ? " " + version : "") + " · " + label;
          return (
            <label className="field" key={key}>
              {label}
              <input
                maxLength={1000}
                value={entries[key] || ""}
                onChange={(e) => {
                  const data = { ...entries };
                  if (e.target.value) data[key] = e.target.value;
                  else delete data[key];
                  update(
                    Object.entries(data)
                      .map(([k, v]) => k + "=" + v)
                      .join("\n"),
                  );
                }}
              />
            </label>
          );
        })}
      </div>
      <label className="field">
        {tr("m280")} · {Object.keys(entries).length}/50
        <textarea rows={5} value={rows} onChange={(e) => update(e.target.value)} />
      </label>
    </>
  );
}
