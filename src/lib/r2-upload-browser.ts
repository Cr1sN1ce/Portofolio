import { sha256 } from "@noble/hashes/sha2.js";
import { md5 } from "@noble/hashes/legacy.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { partLength, partSize } from "./media-upload";

export async function fingerprint(file: File, signal: AbortSignal) {
  const hash = sha256.create();
  const checksums: string[] = [];
  for (let offset = 0; offset < file.size; offset += partSize) {
    signal.throwIfAborted();
    const bytes = new Uint8Array(await file.slice(offset, offset + partSize).arrayBuffer());
    hash.update(bytes);
    checksums.push(btoa(String.fromCharCode(...md5(bytes))));
  }
  signal.throwIfAborted();
  return {digest: bytesToHex(hash.digest()), checksums};
}

function putPart(url: string, body: Blob, checksum: string, signal: AbortSignal, progress: (bytes: number) => void) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    xhr.open("PUT", url);
    xhr.timeout = 300_000;
    xhr.setRequestHeader("Content-MD5", checksum);
    xhr.upload.onprogress = event => progress(event.loaded);
    xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`R2 HTTP ${xhr.status}`));
    xhr.onerror = xhr.ontimeout = xhr.onabort = () => reject(new Error("R2 transfer interrupted"));
    xhr.onloadend = () => signal.removeEventListener("abort", abort);
    signal.addEventListener("abort", abort, {once: true});
    xhr.send(body);
  });
}

export async function uploadParts(file: File, checksums: string[], completed: Set<number>, signal: AbortSignal,
  sign: (part: number, checksum: string) => Promise<string>, progress: (bytes: number) => void) {
  let sent = 0;
  for (const [index, checksum] of checksums.entries()) {
    const part = index + 1;
    const length = partLength(file.size, part)!;
    if (!completed.has(part)) {
      const offset = index * partSize;
      for (let attempt = 1; ; attempt++) {
        signal.throwIfAborted();
        try {
          const url = await sign(part, checksum);
          progress(sent);
          await putPart(url, file.slice(offset, offset + length), checksum, signal, bytes => progress(sent + bytes));
          completed.add(part);
          break;
        } catch (error) {
          if (signal.aborted || attempt === 3) throw error;
          await new Promise(resolve => setTimeout(resolve, attempt * 500));
        }
      }
    }
    sent += length;
    progress(sent);
  }
}
