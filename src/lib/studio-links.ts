import { safeUrl } from "./urls";
export function repository(value: unknown) {
  const url = typeof value === "string" && safeUrl(value);
  if (!url) return;
  const u = new URL(url);
  if (u.origin !== "https://github.com" || u.search || u.hash) return;
  const m = u.pathname.match(/^\/([\w-]{1,39})\/([\w.-]{1,100})\/?$/);
  if (m && m[2] !== "." && m[2] !== "..") return m[1] + "/" + m[2];
}
export function channel(value: unknown) {
  const url = typeof value === "string" && safeUrl(value);
  if (!url) return;
  const u = new URL(url);
  if (u.origin !== "https://t.me" || u.search || u.hash) return;
  const name = u.pathname.match(/^\/([a-zA-Z][\w]{4,31})\/?$/)?.[1];
  if (name) return "@" + name.toLowerCase();
}
export function validLink(kind: string, value: string) {
  if (!safeUrl(value)) return false;
  const url = new URL(value);
  if (kind === "telegram") return !!channel(value);
  if (kind === "github") return url.origin === "https://github.com";
  if (kind === "github-releases")
    return url.origin === "https://github.com" && /^\/[\w-]+\/[\w.-]+\/releases\/?$/.test(url.pathname);
  return true;
}
export function releaseText(
  slug: string,
  version: string,
  track: string,
  notes: string,
  repo?: string,
  compact = false,
  photo = false,
) {
  return [
    slug + " · " + version + " (" + track + ")",
    !compact && notes.slice(0, photo ? 510 : 2300),
    "https://n1ce-portfolio.vercel.app/projects/" + encodeURIComponent(slug),
    repo && "https://github.com/" + repo,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function telegramPhoto(
  asset?: { id: string; kind: string; mime: string; bytes: number; object_path: string | null } | null,
) {
  if (
    !asset ||
    asset.kind !== "image" ||
    !["image/jpeg", "image/png"].includes(asset.mime) ||
    asset.bytes > 5_000_000 ||
    !asset.object_path ||
    !/^[a-f0-9-]{36}$/.test(asset.id)
  )
    return;
  const name = asset.object_path.split("/").at(-1);
  if (!name || !/^asset\.(png|jpg|jpeg)$/i.test(name)) return;
  return "https://n1ce-portfolio.vercel.app/api/media/" + asset.id + "/" + name;
}
