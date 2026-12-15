import { getFormText } from "@/app/admin/form-messages";
import { announce } from "../../studio-actions";
import { requireOwner } from "@/lib/supabase/owner";
import { channel, releaseText, repository } from "@/lib/studio-links";
import { Button } from "@/components/ui/button";
export default async function Telegram({ searchParams }: PageProps<"/admin/telegram">) {
  const tr = await getFormText();

  const db = await requireOwner();
  const [{ data }, q] = await Promise.all([
    db
      .from("projects")
      .select(
        "slug,project_links(kind,url),project_releases(id,version,notes,channel,publication_status,studio_delivery(channel,status,updated_at))",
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
      {!enabled && <p className="sheet">{tr("m188")}</p>}
      {q.blocked && <p role="alert">{tr("m189")}</p>}
      {!rows?.length && <p>{tr("m190")}</p>}
      {rows?.map(({ p, r }) => {
        const chat = channel(p.project_links.find((l) => l.kind === "telegram")?.url);
        const last = r.studio_delivery.find((d) => d.channel === chat);
        return (
          <details className="sheet" key={r.id}>
            <summary>
              {p.slug} · {r.version} · {chat || tr("m191")} · {last?.status || tr("m192")}
            </summary>
            <pre className="whitespace-pre-wrap">
              {releaseText(
                p.slug,
                r.version,
                r.channel,
                r.notes,
                repository(p.project_links.find((l) => l.kind === "github")?.url),
              )}
            </pre>
            {chat && enabled && (!last || last.status === "failed") && (
              <form action={announce}>
                <input type="hidden" name="release" value={r.id} />
                <input type="hidden" name="channel" value={chat} />
                <input type="hidden" name="retry" value={last ? "yes" : "no"} />
                <label>
                  <input type="checkbox" required name="confirmation" value="send" /> {tr("m193")} {chat}
                </label>
                <Button>{tr("m194")}</Button>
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
