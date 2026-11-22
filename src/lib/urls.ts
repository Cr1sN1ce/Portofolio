export function safeUrl(value: string | null | undefined): string | undefined {
  if (!value) return;
  try {
    const url = new URL(value);
    if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch {
    return;
  }
}

export function mediaUrl(value: string | null | undefined) {
  if (value && /^\/(?!\/)[a-zA-Z0-9/_-]+\.[a-zA-Z0-9]+$/.test(value)) return value;
  return safeUrl(value);
}

export function assetHref(value: string | null | undefined, preview = false) {
  const url = mediaUrl(value);
  return preview && url?.startsWith("/api/media/") ? url + "?preview=1" : url;
}

export function unoptimizedAsset(url: string) {
  return url.startsWith("http") || url.startsWith("/api/media/");
}
