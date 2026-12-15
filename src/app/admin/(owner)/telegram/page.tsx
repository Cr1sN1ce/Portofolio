import { getFormText } from "@/app/admin/form-messages";
import { announce } from "../../studio-actions";
import { requireOwner } from "@/lib/supabase/owner";
import { channel, telegramPhoto, releaseText, repository } from "@/lib/studio-links";
import { Button } from "@/components/ui/button";
export default async function Telegram({ searchParams }: PageProps<"/admin/telegram">) {
  const tr = await getFormText();

  const db = await requireOwner();
  const [{ data }, q] = await Promise.all([
    db
      .from("projects")
      .select(
        "slug,project_media(cover,media_assets(id,object_path,mime,kind,bytes)),project_links(kind,url),project_releases(id,version,notes,channel,publication_status,studio_delivery(channel,status,updated_at))",
      )
      .eq("publication_status", "published"),
    searchParams,
  ]);
  const enabled = process.env.VERCEL_ENV === "production" && !!process.env.TELEGRAM_BOT_TOKEN;
  const rows = data?.flatMap((p) =>
    p.project_releases.filter((r) => r.publication_status === "published").map((r) => ({ r, p })),
  );
  return (
    <section className="admin-panel">
      <h1>Telegram</h1>
      <form className="actions">
        <select
          aria-label={tr("template")}
          name="template"
          defaultValue={q.template === "compact" ? "compact" : "full"}
        >
          <option value="full">{tr("full")}</option>
          <option value="compact">{tr("compact")}</option>
        </select>
        <label>
          <input type="checkbox" name="cover" value="yes" defaultChecked={q.cover === "yes"} /> {tr("withCover")}
        </label>
        <button className="site-button secondary">{tr("previewPost")}</button>
      </form>
      {!enabled && <p className="sheet">{tr("m188")}</p>}
      {q.blocked && <p role="alert">{tr("m189")}</p>}
      {!rows?.length && <p>{tr("m190")}</p>}
      {rows?.map(({ p, r }) => {
        const asset = p.project_media.find((m) => m.cover)?.media_assets;
        const photo = q.cover === "yes" ? telegramPhoto(Array.isArray(asset) ? asset[0] : asset) : undefined;
        const chat = channel(p.project_links.find((l) => l.kind === "telegram")?.url);
        const last = r.studio_delivery.find((d) => d.channel === chat);
        return (
          <details className="sheet" key={r.id}>
            <summary>
              {p.slug} · {r.version} · {chat || tr("m191")} · {last?.status || tr("m192")}
            </summary>
            {q.cover === "yes" && <p>{photo ? tr("withCover") : tr("noPhoto")}</p>}
            <pre className="whitespace-pre-wrap">
              {releaseText(
                p.slug,
                r.version,
                r.channel,
                r.notes,
                repository(p.project_links.find((l) => l.kind === "github")?.url),
                q.template === "compact",
                !!photo,
              )}
            </pre>
            {chat && enabled && (!last || last.status === "failed") && (
              <form action={announce}>
                <input type="hidden" name="template" value={q.template === "compact" ? "compact" : "full"} />
                {photo && <input type="hidden" name="photo" value={photo} />}
                <input type="hidden" name="release" value={r.id} />
                <input type="hidden" name="channel" value={chat} />
                <input type="hidden" name="retry" value={last ? "yes" : "no"} />
                <label>
                  <input type="checkbox" required name="confirmation" value="send" /> {tr("m193")} {chat}
                </label>
                <Button type="submit">{tr("m194")}</Button>
              </form>
            )}
            {r.studio_delivery.map((d) => (
              <p key={d.channel}>
                {d.updated_at} · {d.channel} · {d.status}
              </p>
            ))}
          </details>
        );
      })}
    </section>
  );
}
