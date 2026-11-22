import { createHash } from "node:crypto";
import { documentLimit } from "./media-upload";
import { docxMime, isPdfDocument, isWordDocument } from "./document-format";
import { fileTypeFromBuffer } from "file-type";

export async function verifyMedia(response: Response, size: number, expectedMime: string) {
  const document = expectedMime === docxMime || expectedMime === "application/pdf";
  if (document && size > documentLimit) return null;
  if (!response.ok || !response.body) return null;
  const reader = response.body.getReader();
  const hash = createHash("sha256");
  const prefix = Buffer.alloc(64 * 1024);
  const container = document ? Buffer.alloc(size) : null;
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (bytes + value.length > size) return null;
      if (bytes < prefix.length) prefix.set(value.subarray(0, prefix.length - bytes), bytes);
      if (container) container.set(value, bytes);
      bytes += value.length;
      hash.update(value);
    }
    if (bytes !== size) return null;
    if (container) {
      const valid = expectedMime === docxMime ? isWordDocument(container) : isPdfDocument(container);
      return valid ? hash.digest("hex") : null;
    }
    const detected = await fileTypeFromBuffer(prefix.subarray(0, Math.min(bytes, prefix.length))).catch(() => undefined);
    return detected?.mime === expectedMime ? hash.digest("hex") : null;
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}
