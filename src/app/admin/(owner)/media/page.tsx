import { getFormText } from "@/app/admin/form-messages";
import { UploadQueue } from "@/components/admin/queue";
import Image from "next/image";
import { requireOwner } from "@/lib/supabase/owner";
import { assetUrl } from "@/content/database";
import { assetHref } from "@/lib/urls";
import { MediaUpload } from "@/components/admin/media-upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { registerExternalMedia, deleteMedia, cleanExpiredUploads } from "../../media-actions";

export default async function Media({ searchParams }: PageProps<"/admin/media">) {
  const tr = await getFormText();

  const client = await requireOwner();
  const query = await searchParams;
  const grid = query.view === "grid";
  const term = typeof query.q === "string" ? query.q.replace(/[^\p{L}\p{N}. -]/gu, "").slice(0, 80) : "";
  const page = Math.max(0, Math.floor(Number(query.page) || 0));
  const kind = String(query.kind || "");
  let list = client
    .from("media_assets")
    .select("id,kind,alt,url,object_path,bytes,file_name")
    .order("created_at", { ascending: query.sort === "old" });
  if (term) list = list.or("file_name.ilike.%" + term + "%,alt.ilike.%" + term + "%");
  if (["image", "video", "installer", "document"].includes(kind)) list = list.eq("kind", kind);
  if (typeof query.asset === "string" && /^[a-f0-9-]{36}$/.test(query.asset)) list = list.eq("id", query.asset);
  const { data, error } = await list.range(page * 20, page * 20 + 19);
  if (error) throw new Error(tr("m94"));
  const errors: Record<string, string> = {
    used: tr("m95"),
    "legacy-cleanup": tr("m96"),
    cleanup: tr("m97"),
    url: tr("m98"),
  };
  return (
    <section className="admin-panel">
      <h1>{tr("m99")}</h1>
      {typeof query.error === "string" && <p role="alert">{errors[query.error] ?? tr("m100")}</p>}
      {query.saved && <p role="status">{tr("m101")}</p>}
      <div id="upload">
        <UploadQueue />
        <details>
          <summary>{tr("m102")}</summary>
          <MediaUpload />
        </details>
      </div>
      {query.cleaned && <p role="status">{tr("m103")}</p>}
      <form action={cleanExpiredUploads}>
        <Button type="submit" variant="outline">
          {tr("m104")}
        </Button>
      </form>
      <h2>{tr("m105")}</h2>
      <form className="admin-grid" action={registerExternalMedia}>
        <label className="field">
          {tr("m106")}
          <select name="kind">
            <option value="image">{tr("m107")}</option>
            <option value="video">{tr("m108")}</option>
          </select>
        </label>
        <label className="field">
          URL
          <Input name="url" type="url" required />
        </label>
        <label className="field">
          {tr("m109")}
          <Input name="alt" maxLength={200} />
        </label>
        <label className="field">
          {tr("m110")}
          <Input name="poster" type="url" />
        </label>
        <Button type="submit">{tr("m111")}</Button>
      </form>
      <form className="actions">
        <Input name="q" placeholder={tr("m112")} defaultValue={term} />
        <select name="kind" defaultValue={kind}>
          <option value="">{tr("m113")}</option>
          {["image", "video", "installer", "document"].map((k, i) => (
            <option key={k} value={k}>
              {[tr("m107"), tr("m108"), tr("m114"), tr("m115")][i]}
            </option>
          ))}
        </select>
        <select name="sort" defaultValue={String(query.sort)}>
          <option value="new">{tr("m116")}</option>
          <option value="old">{tr("m117")}</option>
        </select>
        <select name="view" aria-label={tr("list") + " / " + tr("grid")} defaultValue={grid ? "grid" : "list"}>
          <option value="list">{tr("list")}</option>
          <option value="grid">{tr("grid")}</option>
        </select>
        <Button type="submit">{tr("m90")}</Button>
        {page > 0 && (
          <Button type="submit" name="page" value={page - 1}>
            {tr("m39")}
          </Button>
        )}
        {data.length === 20 && (
          <Button type="submit" name="page" value={page + 1}>
            {tr("m40")}
          </Button>
        )}
      </form>
      {!data.length && <p>{tr("m118")}</p>}
      <div className="table-scroll">
        <table className={grid ? "admin-table media-grid" : "admin-table"}>
          <thead>
            <tr>
              <th scope="col">{tr("m67")}</th>
              <th scope="col">{tr("m106")}</th>
              <th scope="col">{tr("m119")}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((asset) => {
              const href = assetHref(assetUrl(asset), true);
              const name = asset.file_name || asset.alt || asset.object_path || asset.url;
              const download = asset.object_path && href ? href + "&download=1" : href;
              return (
                <tr key={asset.id}>
                  <td>
                    {href && asset.kind === "image" && (
                      <Image
                        unoptimized
                        width={120}
                        height={78}
                        src={href}
                        alt={asset.alt || ""}
                        className="object-contain max-h-24"
                      />
                    )}
                    {href && asset.kind === "video" && (
                      <video controls playsInline preload="none" width={195} src={href} />
                    )}
                    {name}
                    {asset.bytes && (
                      <small>
                        {" "}
                        · {(asset.bytes / 1024 ** 2).toFixed(2)} {tr("m120")}
                      </small>
                    )}
                  </td>
                  <td>{asset.kind}</td>
                  <td>
                    {download && (
                      <a href={download} target="_blank" rel="noreferrer">
                        {tr("m121")}
                      </a>
                    )}
                    {asset.object_path && (
                      <details>
                        <summary>{tr("m122")}</summary>
                        <MediaUpload kind={asset.kind} replacement={asset.id} />
                      </details>
                    )}
                    <details>
                      <summary>{tr("m123")}</summary>
                      <form action={deleteMedia.bind(null, asset.id)}>
                        <Button variant="destructive" type="submit">
                          {tr("m77")}
                        </Button>
                      </form>
                    </details>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
