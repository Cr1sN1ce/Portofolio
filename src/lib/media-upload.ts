export const uploadLimit = 200 * 1024 ** 2;
export const partSize = 16 * 1024 ** 2;

export function partLength(bytes: number, part: number) {
  if (!Number.isInteger(part) || part < 1 || (part - 1) * partSize >= bytes) return null;
  return Math.min(partSize, bytes - (part - 1) * partSize);
}

const types = {
  pdf: ["application/pdf", "document"],
  docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "document"],
  pptx: ["application/vnd.openxmlformats-officedocument.presentationml.presentation", "document"],
  jpg: ["image/jpeg", "image"], jpeg: ["image/jpeg", "image"], png: ["image/png", "image"],
  webp: ["image/webp", "image"], avif: ["image/avif", "image"], svg: ["image/svg+xml", "image"],
  mp4: ["video/mp4", "video"], webm: ["video/webm", "video"], zip: ["application/zip", "installer"],
  rar: ["application/vnd.rar", "installer"], "7z": ["application/x-7z-compressed", "installer"],
  msix:["application/msix","installer"], "tar.gz":["application/gzip","installer"],
  appimage:["application/vnd.appimage","installer"], deb:["application/vnd.debian.binary-package","installer"],
  rpm:["application/x-rpm","installer"],pkg:["application/vnd.apple.installer+xml","installer"],
  exe: ["application/x-msdownload", "installer"], msi: ["application/x-msi", "installer"],
  dmg: ["application/x-apple-diskimage", "installer"], apk: ["application/vnd.android.package-archive", "installer"],
} as const;

export function uploadType(name: string) {
  const extension = name.toLowerCase().endsWith(".tar.gz")?"tar.gz":name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];
  if (!extension || !Object.hasOwn(types, extension)) return null;
  const [mime, kind] = types[extension as keyof typeof types];
  return { extension, mime, kind, contentType: kind === "installer" || kind === "document" ? "application/octet-stream" : mime };
}
