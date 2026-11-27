import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { partLength, partSize, uploadLimit, uploadType } from "@/lib/media-upload";
import { fingerprint, uploadParts } from "@/lib/r2-upload-browser";

afterEach(() => vi.unstubAllGlobals());

describe("direct R2 upload", () => {
  it("accepts supported extensions and rejects HTML", () => {
    for (const extension of ["exe", "msi", "zip", "rar", "7z", "apk", "pdf", "docx", "pptx", "png", "jpg", "webp", "svg", "mp4", "webm", "dmg", "avif"]) {
      expect(uploadType(`asset.${extension.toUpperCase()}`), extension).not.toBeNull();
    }
    expect(uploadType("setup.EXE")?.contentType).toBe("application/octet-stream");
    expect(uploadType("portrait.png.html")).toBeNull();
    expect(uploadLimit).toBe(209715200);
  });

  it.each([1, 50, 100, 199, 200])("partitions %i MiB exactly", size => {
    const bytes = size * 1024 ** 2;
    const count = Math.ceil(bytes / partSize);
    const parts = Array.from({length: count}, (_, index) => partLength(bytes, index + 1));
    expect(parts.reduce<number>((sum, length) => sum + (length ?? 0), 0)).toBe(bytes);
    expect(parts.slice(0, -1).every(length => length === partSize)).toBe(true);
    expect(partLength(bytes, count + 1)).toBeNull();
  });

  it("calculates the full SHA-256 and per-part Content-MD5", async () => {
    const result = await fingerprint(new File(["payload"], "test.zip"), new AbortController().signal);
    expect(result.digest).toBe(createHash("sha256").update("payload").digest("hex"));
    expect(result.checksums).toEqual([createHash("md5").update("payload").digest("base64")]);
  });

  it("re-signs and retries a failed part without resending completed parts", async () => {
    const sign = vi.fn().mockResolvedValue("https://test.invalid/");
    let attempts = 0;
    class Transfer {
      upload = {};
      status = 500;
      onload?: () => void;
      onloadend?: () => void;
      open() {}
      setRequestHeader() {}
      send() {
        this.status = ++attempts === 1 ? 500 : 200;
        this.onload?.();
        this.onloadend?.();
      }
    }
    vi.stubGlobal("XMLHttpRequest", Transfer);
    const file = new File([new Uint8Array(partSize + 1)], "test.zip");
    const completed = new Set([1]);
    await uploadParts(file, ["first", "second"], completed, new AbortController().signal, sign, vi.fn());
    expect(sign.mock.calls).toEqual([[2, "second"], [2, "second"]]);
    expect(completed).toEqual(new Set([1, 2]));
  });

  it("aborts an active PUT without retrying it", async () => {
    const controller = new AbortController();
    class Transfer {
      upload = {};
      onabort?: () => void;
      open() {}
      setRequestHeader() {}
      send() { controller.abort(); }
      abort() { this.onabort?.(); }
    }
    vi.stubGlobal("XMLHttpRequest", Transfer);
    const sign = vi.fn().mockResolvedValue("https://test.invalid/");
    await expect(uploadParts(new File(["x"], "test.zip"), ["checksum"], new Set(), controller.signal, sign, vi.fn())).rejects.toThrow();
    expect(sign).toHaveBeenCalledTimes(1);
  });
});
