"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { bulkProjects } from "@/app/admin/bulk";
import { Button } from "@/components/ui/button";
import { Box } from "lucide-react";
type Row = {
  id: string;
  slug: string;
  title: string;
  publication_status: string;
  lifecycle: string;
  updated_at: string;
  position: number;
  category: string;
  version: string;
  count: number;
  platforms: string;
};
export function ProjectTable({
  data,
  categories,
  grid,
}: {
  grid: boolean;
  data: Row[];
  categories: { id: string; name: string }[];
}) {
  const tr = useTranslations("forms");

  const [term, search] = useState(""),
    [filter, choose] = useState(""),
    [selected, select] = useState<string[]>([]),
    [page, go] = useState(0),
    [result, report] = useState(""),
    [busy, pending] = useState(false);
  const [category, setCategory] = useState(categories[0]?.id ?? ""),
    [tech, setTech] = useState(""),
    [life, setLife] = useState("active");
  const router = useRouter();
  const status = (p: Row) =>
    p.lifecycle === "archived" ? tr("m2") : p.publication_status === "published" ? tr("m265") : tr("m62");
  const filtered = data.filter(
    (p) =>
      (!filter || status(p) === filter) &&
      [p.title, p.slug, p.category].join(" ").toLowerCase().includes(term.toLowerCase()),
  );
  const entries = selected.flatMap((id) => data.filter((p) => p.id === id));
  async function apply(
    op:
      | "archive"
      | "draft"
      | "order"
      | "publish"
      | "lifecycle"
      | "techAdd"
      | "techRemove"
      | "categoryAdd"
      | "categoryRemove",
    value?: string,
  ) {
    if (
      !confirm(
        (op === "publish" ? tr("publishSelected") : op === "archive" ? tr("m25") : op) +
          " · " +
          tr("m327") +
          entries.length +
          ")?\n" +
          entries.map((p) => p.slug).join(", "),
      )
    )
      return;
    pending(true);
    try {
      const errors = await bulkProjects(
        entries.map(({ id, updated_at }) => ({ id, updated_at })),
        op,
        value,
      );
      report(
        errors.length
          ? "" +
              tr("m328") +
              " " +
              entries
                .filter((p) => errors.includes(p.id))
                .map((p) => p.slug)
                .join(", ")
          : "" + tr("m329") + " " + entries.length,
      );
      select([]);
      router.refresh();
    } finally {
      pending(false);
    }
  }
  return (
    <>
      <div className="actions">
        <input
          type="search"
          placeholder={tr("m330")}
          aria-label={tr("m331")}
          value={term}
          onChange={(e) => {
            search(e.target.value);
            go(0);
          }}
        />
        <select
          aria-label={tr("m70")}
          value={filter}
          onChange={(e) => {
            choose(e.target.value);
            go(0);
          }}
        >
          <option value="">{tr("m332")}</option>
          {[tr("m62"), tr("m265"), tr("m2")].map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        <span>
          {filtered.length} {tr("m333")}
        </span>
      </div>
      {!!entries.length && (
        <div className="actions">
          <b>
            {tr("m334")} {entries.length}
          </b>
          <Button disabled={busy} onClick={() => apply("draft")}>
            {tr("m335")}
          </Button>
          <Button disabled={busy} onClick={() => apply("archive")}>
            {tr("m25")}
          </Button>
          <Button disabled={busy} onClick={() => apply("order")}>
            {tr("m336")}
          </Button>
          <Button disabled={busy} onClick={() => apply("publish")}>
            {tr("publishSelected")}
          </Button>
          <select aria-label={tr("m264")} value={life} onChange={(e) => setLife(e.target.value)}>
            {["planned", "active", "completed", "unknown"].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
          <Button disabled={busy} onClick={() => apply("lifecycle", life)}>
            {tr("m264")}
          </Button>
          <select aria-label={tr("m272")} value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <Button disabled={busy || !category} onClick={() => apply("categoryAdd", category)}>
            + {tr("m272")}
          </Button>
          <Button disabled={busy || !category} onClick={() => apply("categoryRemove", category)}>
            − {tr("m272")}
          </Button>
          <input
            aria-label={tr("m260")}
            placeholder={tr("m260")}
            value={tech}
            maxLength={200}
            onChange={(e) => setTech(e.target.value)}
          />
          <Button disabled={busy || !tech.trim()} onClick={() => apply("techAdd", tech)}>
            + {tr("m260")}
          </Button>
          <Button disabled={busy || !tech.trim()} onClick={() => apply("techRemove", tech)}>
            − {tr("m260")}
          </Button>
          <a
            download="projects.json"
            href={"data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(entries, null, 2))}
          >
            {tr("m337")}
          </a>
        </div>
      )}
      <p role="status" hidden={!result}>
        {result}
      </p>
      <div className="table-scroll">
        <table className={grid ? "admin-table projects media-grid" : "admin-table projects"}>
          <thead>
            <tr>
              {[tr("m338"), tr("m49"), tr("m339"), tr("m70"), tr("m340"), tr("m183"), tr("m341"), tr("m119")].map(
                (k) => (
                  <th key={k}>{k}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {filtered.slice(page * 12, page * 12 + 12).map((p) => (
              <tr key={p.id}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={p.slug}
                    disabled={busy || (!selected.includes(p.id) && selected.length >= 50)}
                    checked={selected.includes(p.id)}
                    onChange={(e) =>
                      select(e.target.checked ? [...selected, p.id] : selected.filter((id) => id !== p.id))
                    }
                  />
                </td>
                <td>
                  <Link href={"/studio/projects/" + p.id}>
                    <Box className="inline" size={15} /> {p.title}
                  </Link>
                  <div className="sub">{p.slug}</div>
                </td>
                <td data-name={tr("m339")}>{p.category}</td>
                <td data-name={tr("m70")}>{status(p)}</td>
                <td data-name={tr("m14")}>
                  <span>
                    {p.version || "—"} · {p.count}
                  </span>
                </td>
                <td data-name={tr("m183")}>{p.platforms || "—"}</td>
                <td data-name={tr("m341")}>
                  <time>{p.updated_at.slice(0, 10)}</time>
                </td>
                <td>
                  <details>
                    <summary>{tr("m342")}</summary>
                    <Link href={"/studio/projects/" + p.id + "/preview"}>{tr("m343")}</Link>
                    <br />
                    <Link href={"/studio/projects/new?copy=" + p.id}>{tr("m344")}</Link>
                    <br />
                    <Link href={"/studio/releases?project=" + p.id}>{tr("m345")}</Link>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!filtered.length && <p>{tr("m346")}</p>}
      <div className="actions">
        <Button disabled={!page} variant="outline" onClick={() => go(page - 1)}>
          {tr("m39")}
        </Button>
        {page + 1} / {Math.max(1, Math.ceil(filtered.length / 12))}
        <Button variant="outline" disabled={(page + 1) * 12 >= filtered.length} onClick={() => go(page + 1)}>
          {tr("m40")}
        </Button>
      </div>
    </>
  );
}
