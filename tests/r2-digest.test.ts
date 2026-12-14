import { expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { verifyR2Digest } from "@/lib/r2-upload-server";

const {send} = vi.hoisted(() => ({send: vi.fn()}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/r2", () => ({r2: () => ({client: {send}, bucket: "test"})}));

it("compares the stored stream with the expected length and SHA-256", async () => {
  const chunks = [Buffer.from("file"), Buffer.from(" data")];
  const digest = createHash("sha256").update(Buffer.concat(chunks)).digest("hex");
  send.mockImplementation(async () => ({
    Body: {transformToWebStream: () => Readable.toWeb(Readable.from(chunks))},
  }));
  expect(await verifyR2Digest("object", 9, digest)).toBe(true);
  expect(await verifyR2Digest("object", 9, "0".repeat(64))).toBe(false);
  expect(await verifyR2Digest("object", 8, digest)).toBe(false);
  expect(await verifyR2Digest("object", 10, digest)).toBe(false);
});
