import { uploadBucket } from "./media-upload";

export type UploadTicket = { id: string; path: string; endpoint: string; token: string; publicKey: string; contentType: string };
const chunkSize = 6 * 1024 * 1024;

function uploadHeaders(ticket: UploadTicket) {
  return { "Tus-Resumable": "1.0.0", "x-signature": ticket.token, apikey: ticket.publicKey };
}

export async function terminateTusUpload(ticket: UploadTicket, location: string) {
  if (new URL(location).origin !== new URL(ticket.endpoint).origin) return;
  // Some Storage installations do not implement TUS termination; the provider expires those sessions.
  await fetch(location, { method: "DELETE", headers: uploadHeaders(ticket), redirect: "error", signal: AbortSignal.timeout(4000) })
    .catch(() => undefined);
}

function metadata(values: Record<string, string>) {
  return Object.entries(values).map(([key, value]) => key + " " + btoa(value)).join(",");
}

export async function tusUpload(
  ticket: UploadTicket, file: File, previous: string | undefined, signal: AbortSignal,
  onLocation: (location: string) => void, onProgress: (bytes: number) => void,
) {
  const headers = uploadHeaders(ticket);
  const request = (url: string, init: RequestInit) => fetch(url, { ...init, signal, redirect: "error" });
  let location = previous;
  let offset = 0;
  if (location) {
    if (new URL(location).origin !== new URL(ticket.endpoint).origin) throw new Error("Недопустимый адрес загрузки.");
    const result = await request(location, { method: "HEAD", headers });
    if (result.status === 404 || result.status === 410) location = undefined;
    else {
      const raw = result.headers.get("Upload-Offset");
      offset = raw !== null && /^\d+$/.test(raw) ? Number(raw) : -1;
      if (!result.ok || offset < 0 || offset > file.size) throw new Error("Не удалось восстановить загрузку.");
    }
  }
  if (!location) {
    const result = await request(ticket.endpoint, { method: "POST", headers: {
      ...headers, "Upload-Length": String(file.size),
      "Upload-Metadata": metadata({ bucketName: uploadBucket, objectName: ticket.path, contentType: ticket.contentType, cacheControl: "60" }),
    } });
    const address = result.headers.get("Location");
    if (!result.ok || !address) throw new Error("Storage отклонил создание загрузки.");
    const target = new URL(address, ticket.endpoint);
    if (target.origin !== new URL(ticket.endpoint).origin || target.username || target.password) {
      throw new Error("Storage вернул неожиданный адрес.");
    }
    location = target.href;
    onLocation(location);
    offset = 0;
  }
  onProgress(offset);
  while (offset < file.size) {
    const end = Math.min(offset + chunkSize, file.size);
    const result = await request(location, { method: "PATCH", headers: {
      ...headers, "Content-Type": "application/offset+octet-stream", "Upload-Offset": String(offset),
    }, body: file.slice(offset, end) });
    if (!result.ok || result.headers.get("Upload-Offset") !== String(end)) {
      throw new Error("Передача прервана. Повторите попытку для продолжения.");
    }
    offset = end;
    onProgress(offset);
  }
}
