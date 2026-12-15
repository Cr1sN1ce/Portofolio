"use server";
import { checkMutation } from "@/lib/supabase/owner";
import { z } from "zod";
import { redirect } from "next/navigation";
import { updateTag, revalidatePath } from "next/cache";
import { channel, repository, telegramPhoto, releaseText } from "@/lib/studio-links";

export async function postNews(form: FormData) {
  const db = await checkMutation();
  const parsed = z
    .object({
      project_id: z.uuid(),
      title: z.string().trim().min(1).max(150),
      body: z.string().trim().min(1).max(8000),
      status: z.enum(["draft", "published", "archived"]),
      publish_at: z.iso.datetime(),
    })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/studio/updates?error=1");
  const id = form.get("id");
  const result = id
    ? await db.from("studio_posts").update(parsed.data).eq("id", z.uuid().parse(id)).select("id").single()
    : await db.from("studio_posts").insert(parsed.data);
  if (result.error) redirect("/studio/updates?error=1");
  updateTag("portfolio");
  revalidatePath("/studio/updates");
  redirect("/studio/updates?saved=1");
}

export async function syncGithub(form: FormData) {
  const db = await checkMutation();
  const id = z.uuid().parse(form.get("id"));
  const { data } = await db
    .from("project_links")
    .select("url")
    .eq("project_id", id)
    .eq("kind", "github")
    .limit(1)
    .maybeSingle();
  const repo = repository(data?.url);
  if (!repo) redirect("/studio/github?error=1");
  const prior = await db.from("studio_sync").select("metadata,checked_at").eq("project_id", id).maybeSingle();
  const existing = prior.data?.metadata?.repo === repo ? prior.data.metadata : null;
  if (existing && prior.data && Date.parse(prior.data.checked_at) > Date.now() - 60000)
    redirect("/studio/github?cached=1");
  try {
    const get = async (path: string, key: string) => {
      const old = existing?.[key];
      const r = await fetch("https://api.github.com/repos/" + repo + path, {
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(7000),
        headers: { Accept: "application/vnd.github+json", ...(old?.etag ? { "If-None-Match": old.etag } : {}) },
      });
      if (r.status === 304 && old) return old;
      if (r.status === 404 && path) return null;
      if (!r.ok) throw Error();
      const d = await r.json();
      const etag = r.headers.get("etag");
      if (path === "/readme") return { etag, name: d.name, size: d.size };
      if (path) return { etag, version: d.tag_name, notes: String(d.body || "").slice(0, 12000) };
      return {
        etag,
        description: d.description,
        stars: d.stargazers_count,
        forks: d.forks_count,
        language: d.language,
        updated: d.updated_at,
      };
    };
    const [info, release, readme] = await Promise.all([
      get("", "info"),
      get("/releases/latest", "release"),
      get("/readme", "readme"),
    ]);
    const result = await db
      .from("studio_sync")
      .upsert({ project_id: id, metadata: { repo, info, release, readme }, checked_at: new Date().toISOString() });
    if (result.error) throw Error();
  } catch {
    redirect("/studio/github?error=1");
  }
  revalidatePath("/studio/github");
  redirect("/studio/github?saved=1");
}

export async function announce(form: FormData) {
  const db = await checkMutation();
  const id = z.uuid().parse(form.get("release"));
  if (
    process.env.VERCEL_ENV !== "production" ||
    !process.env.TELEGRAM_BOT_TOKEN ||
    form.get("confirmation") !== "send"
  )
    redirect("/studio/telegram?blocked=1");
  const { data: r } = await db
    .from("project_releases")
    .select("version,notes,channel,project_id")
    .eq("publication_status", "published")
    .eq("id", id)
    .single();
  if (!r) redirect("/studio/telegram?blocked=1");
  const { data: p } = await db
    .from("projects")
    .select("slug,project_links(kind,url)")
    .eq("id", r.project_id)
    .eq("publication_status", "published")
    .single();
  const destination = channel(p?.project_links.find((l) => l.kind === "telegram")?.url);
  if (!p || !destination || destination !== form.get("channel")) redirect("/studio/telegram?blocked=1");
  let photo: string | undefined;
  if (form.get("photo")) {
    const { data } = await db
      .from("project_media")
      .select("media_assets(id,object_path,mime,kind,bytes)")
      .eq("project_id", r.project_id)
      .eq("cover", true)
      .maybeSingle();
    photo = telegramPhoto(Array.isArray(data?.media_assets) ? data.media_assets[0] : data?.media_assets);
    if (!photo || photo !== form.get("photo")) redirect("/studio/telegram?blocked=1");
  }
  const text = releaseText(
    p.slug,
    r.version,
    r.channel,
    r.notes,
    repository(p.project_links.find((l) => l.kind === "github")?.url),
    form.get("template") === "compact",
    !!photo,
  );
  const key = { release_id: id, channel: destination };
  const claim =
    form.get("retry") === "yes"
      ? await db
          .from("studio_delivery")
          .update({ status: "pending", updated_at: new Date().toISOString() })
          .match(key)
          .eq("status", "failed")
          .select()
          .single()
      : await db.from("studio_delivery").insert({ ...key, status: "pending" });
  if (claim.error) redirect("/studio/telegram?blocked=1");
  let status = "unknown";
  try {
    const res = await fetch(
      "https://api.telegram.org/bot" + process.env.TELEGRAM_BOT_TOKEN + (photo ? "/sendPhoto" : "/sendMessage"),
      {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(9000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          photo
            ? { chat_id: destination, photo, caption: text }
            : { chat_id: destination, text, link_preview_options: { is_disabled: true } },
        ),
      },
    );
    const body = await res.json();
    if (res.ok && body.ok === true) status = "sent";
    else if (res.status >= 400 && res.status < 500 && body.ok === false) status = "failed";
  } catch {}
  await db.from("studio_delivery").update({ status, updated_at: new Date().toISOString() }).match(key);
  revalidatePath("/studio/telegram");
  redirect("/studio/telegram");
}
