import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { tusEndpoint, uploadLimit, uploadType } from "@/lib/media-upload";
import { tusUpload, type UploadTicket } from "@/lib/tus-upload";
import { verifyMedia } from "@/lib/verify-media";

const ticket: UploadTicket = {
  id: "test", path: "incoming/test/asset.png",
  endpoint: "https://example.storage.supabase.co/storage/v1/upload/resumable/sign",
  contentType: "image/png", token: "test-signature", publicKey: "test-public-key",
};
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aM1sAAAAASUVORK5CYII=", "base64");

afterEach(() => vi.unstubAllGlobals());

describe("direct upload", () => {
  it("allowlists extensions and sets a conservative ceiling", () => {
    expect(uploadType("setup.EXE")).toMatchObject({ kind: "installer", contentType: "application/octet-stream" });
    expect(uploadType("portrait.png.html")).toBeNull();
    expect(uploadType("graphic.svg")).toBeNull();
    expect(uploadLimit).toBe(50_000_000);
  });
  it("uses the dedicated Storage origin and validates endpoint config", () => {
    expect(tusEndpoint("https://example.supabase.co")).toBe(ticket.endpoint);
    expect(tusEndpoint("http://127.0.0.1:54321")).toContain("/storage/v1/upload/resumable/sign");
    expect(() => tusEndpoint("https://example.supabase.co", "https://user:password@example.test")).toThrow();
    expect(() => tusEndpoint("http://example.test")).toThrow();
  });
  it("verifies downloaded bytes, size and actual signature", async () => {
    const object = () => new Response(Uint8Array.from(png));
    expect(await verifyMedia(object(), png.length, "image/png")).toEqual(createHash("sha256").update(png).digest("hex"));
    expect(await verifyMedia(object(), png.length + 1, "image/png")).toBeNull();
    expect(await verifyMedia(object(), png.length - 1, "image/png")).toBeNull();
    expect(await verifyMedia(object(), png.length, "image/jpeg")).toBeNull();
  });
  it("resumes from the server offset and sends only the remaining bytes", async () => {
    const file = new File(["123456789"], "test.png");
    const address = ticket.endpoint + "/test";
    const request = vi.fn()
      .mockResolvedValueOnce(new Response(null, {status:200, headers:{"Upload-Offset":"6"}}))
      .mockResolvedValueOnce(new Response(null, {status:204, headers:{"Upload-Offset":"9"}}));
    vi.stubGlobal("fetch", request);
    const progress = vi.fn();
    await tusUpload(ticket, file, address, new AbortController().signal, vi.fn(), progress);
    expect(request.mock.calls.map(([, options]) => options.method)).toEqual(["HEAD", "PATCH"]);
    expect(await request.mock.calls[1][1].body.text()).toBe("789");
    expect(progress.mock.calls).toEqual([[6], [9]]);
  });
  it("declines a cross-origin upload location before transmitting bytes", async () => {
    const request = vi.fn().mockResolvedValue(new Response(null, {status:201, headers:{Location:"https://other.example/upload"}}));
    vi.stubGlobal("fetch", request);
    await expect(tusUpload(ticket, new File(["file"], "file.png"), undefined, new AbortController().signal, vi.fn(), vi.fn())).rejects.toThrow();
    expect(request).toHaveBeenCalledTimes(1);
  });
});
