export const uploadLimit = 50_000_000;
export const documentLimit = 15_000_000;
export const uploadBucket = "portfolio";
const types = {
  pdf: ["application/pdf", "document"],
  docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "document"],
  jpg: ["image/jpeg", "image"], jpeg: ["image/jpeg", "image"], png: ["image/png", "image"],
  webp: ["image/webp", "image"], avif: ["image/avif", "image"], mp4: ["video/mp4", "video"],
  webm: ["video/webm", "video"], zip: ["application/zip", "installer"],
  exe: ["application/x-msdownload", "installer"], msi: ["application/x-msi", "installer"],
  dmg: ["application/x-apple-diskimage", "installer"], apk: ["application/vnd.android.package-archive", "installer"],
} as const;

export function uploadType(name: string) {
  const extension = name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  if (!extension || !Object.hasOwn(types, extension)) return null;
  const [mime, kind] = types[extension as keyof typeof types];
  return { extension, mime, kind, contentType: kind === "installer" ? "application/octet-stream" : mime };
}

export function tusEndpoint(base: string, override?: string) {
  const url = new URL(override || base);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) {
    throw new Error("Invalid Storage URL");
  }
  if (url.username || url.password || url.search || url.hash) throw new Error("Invalid Storage URL");
  if (!override && /^[a-z0-9]+\.supabase\.co$/.test(url.hostname)) {
    url.hostname = url.hostname.replace(".supabase.co", ".storage.supabase.co");
  }
  return new URL(override ? url.pathname : "/storage/v1/upload/resumable/sign", url.origin).href;
}
