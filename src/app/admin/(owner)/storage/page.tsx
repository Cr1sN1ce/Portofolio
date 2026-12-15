import { getFormText } from "@/app/admin/form-messages";
import { readInventory, inspectBucket } from "@/lib/studio-inventory";
import { requireOwner } from "@/lib/supabase/owner";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cleanExpiredUploads } from "../../media-actions";
import { assetHref } from "@/lib/urls";
import { assetUrl } from "@/content/database";

export default async function Page({ searchParams }: PageProps<"/admin/storage">) {
  const tr = await getFormText(),
    client = await requireOwner(),
    q = await searchParams;
  const scanning = q.scan === "1";
  const [files, stats, bucket] = await Promise.all([
    readInventory(),
    client.rpc("studio_stats"),
    scanning ? inspectBucket() : null,
  ]);
  if (!files) return <p role="alert">{tr("unavailable")}</p>;
  const budget = Number(process.env.STORAGE_BUDGET_GIB);
  const size = (b: number) => (b / 1048576).toFixed(2) + " MiB";
  const byType = new Map<string, number>(),
    byProject = new Map<string, number>();
  for (const f of files) {
    byType.set(f.kind, (byType.get(f.kind) || 0) + f.bytes);
    for (const p of f.projects) byProject.set(p, (byProject.get(p) || 0) + f.bytes);
  }
  const keys = new Set(files.map((x) => x.object_path));
  const orphans = bucket ? [...bucket.objects.keys()].filter((k) => !keys.has(k)) : [];
  const amount = bucket
    ? [...bucket.objects.values()].reduce((a, b) => a + b, 0)
    : files.reduce((a, b) => a + b.bytes, 0);
  const param = (key: string) => (typeof q[key] === "string" ? String(q[key]).slice(0, 90) : "");
  const term = param("q"),
    kind = param("kind"),
    state = param("state"),
    sort = param("sort");
  const filtered = files
    .filter(
      (f) =>
        (!kind || f.kind === kind) &&
        (!state || (state === "linked") === !!f.refs.length) &&
        [f.file_name, ...f.refs].join(" ").toLowerCase().includes(term.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "size"
        ? b.bytes - a.bytes
        : sort === "name"
          ? (a.file_name || "").localeCompare(b.file_name || "")
          : b.created_at.localeCompare(a.created_at),
    );
  const offset = Math.max(0, Math.floor(Number(q.start) || 0));
  const url = (start: number) =>
    "?" + new URLSearchParams({ start: String(start), q: term, kind, state, sort, scan: scanning ? "1" : "0" });
  return (
    <section className="admin-panel">
      <h1>{tr("m177")}</h1>
      <div className="metrics">
        <div className="metric">
          <span>{bucket ? "R2" : tr("m178")}</span>
          <b>{size(amount)}</b>
          <small>
            {bucket?.objects.size ?? files.length} {tr("m180")}{" "}
            {bucket?.pending.length ?? stats.data?.pending ?? "—"}
          </small>
        </div>
        <div className="metric">
          <span>{tr("budget")}</span>
          <b>{Number.isFinite(budget) && budget > 0 ? budget : "—"}</b>
          {Number.isFinite(budget) && budget > 0 && <progress max={budget * 1073741824} value={amount} />}
        </div>
        <div className="metric">
          <span>{tr("noLinks")}</span>
          <b>{files.filter((f) => !f.refs.length).length}</b>
        </div>
      </div>
      {[
        [tr("byType"), byType],
        [tr("byProject"), byProject],
      ].map(([name, map]) => (
        <details key={String(name)}>
          <summary>{String(name)}</summary>
          {Array.from(map as Map<string, number>)
            .sort((a, b) => b[1] - a[1])
            .map(([k, v]) => (
              <p key={k}>
                {k} · {size(v)}
              </p>
            ))}
        </details>
      ))}
      <Link className="site-button secondary" href="?scan=1" prefetch={false}>
        {tr("storageScan")}
      </Link>
      {scanning && !bucket && <p role="alert">{tr("scanFailed")}</p>}
      {bucket && (
        <>
          {[
            [tr("orphans"), orphans],
            [tr("partUploads"), bucket.pending],
          ].map(([name, list]) => (
            <details key={String(name)}>
              <summary>
                {String(name)} · {list.length}
              </summary>
              {(list as string[]).map((k, i) => (
                <p key={i} className="break-all">
                  {k}
                </p>
              ))}
            </details>
          ))}
        </>
      )}
      <form className="actions">
        {scanning && <input type="hidden" name="scan" value="1" />}
        <input name="q" defaultValue={term} aria-label={tr("m89")} placeholder={tr("m89")} />
        <select name="kind" defaultValue={kind} aria-label={tr("byType")}>
          <option value="">{tr("byType")}</option>
          {[...byType.keys()].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <select name="state" defaultValue={state} aria-label={tr("m183")}>
          <option value="">{tr("m183")}</option>
          <option value="linked">{tr("linkedFiles")}</option>
          <option value="free">{tr("noLinks")}</option>
        </select>
        <select name="sort" defaultValue={sort} aria-label={tr("m116")}>
          <option value="">{tr("m116")}</option>
          <option value="name">{tr("m67")}</option>
          <option value="size">{tr("sortSize")}</option>
        </select>
        <button>{tr("m90")}</button>
      </form>
      <div className="table-scroll">
        <table className="admin-table">
          <thead>
            <tr>
              {[tr("m67"), tr("m182"), tr("m183"), "SHA-256", tr("m184")].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.slice(offset, offset + 25).map((f) => {
              const href = assetHref(assetUrl({ ...f, url: null }), true);
              return (
                <tr key={f.id}>
                  <td>
                    <Link href={"/studio/media?asset=" + f.id}>{f.file_name}</Link>
                    <p>{f.kind}</p>
                    {href && (
                      <a className="underline" href={href + "&download=1"}>
                        {tr("m121")}
                      </a>
                    )}
                  </td>
                  <td>{size(f.bytes)}</td>
                  <td>{f.refs.join(", ") || tr("noLinks")}</td>
                  <td>
                    <details>
                      <summary>{f.sha256?.slice(0, 12) ?? "—"}</summary>
                      <code className="break-all">{f.sha256}</code>
                    </details>
                    {bucket && (
                      <small>
                        {!bucket.objects.has(f.object_path)
                          ? tr("absent")
                          : bucket.objects.get(f.object_path) === f.bytes
                            ? tr("matchSize")
                            : tr("mismatch")}
                      </small>
                    )}
                  </td>
                  <td>{f.created_at.slice(0, 10)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="actions">
        {offset > 0 && <Link href={url(Math.max(0, offset - 25))}>{tr("m39")}</Link>}
        {offset + 25 < filtered.length && <Link href={url(offset + 25)}>{tr("m40")}</Link>}
      </div>
      <details>
        <summary>
          {tr("m186")}
          {stats.data?.expired ?? "—"})
        </summary>
        <form action={cleanExpiredUploads}>
          <Button type="submit" disabled={!stats.data?.expired}>
            {tr("m187")}
          </Button>
        </form>
      </details>
    </section>
  );
}
