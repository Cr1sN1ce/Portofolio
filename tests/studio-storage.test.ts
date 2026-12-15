import { it, expect, vi } from "vitest";
import { createHash } from "node:crypto";
import { verifyR2Format, verifyR2Digest } from "@/lib/r2-upload-server";
import { uploadType } from "@/lib/media-upload";
import { localDraft, projectInput } from "@/lib/admin-schema";

const { send } = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/r2", () => ({ r2: () => ({ client: { send }, bucket: "local-test" }) }));

function mockRead(input: Buffer) {
  send.mockImplementation(({ input: { Range } }: { input: { Range?: string } }) => {
    const [, from, to] = Range?.match(/^bytes=(\d+)-(\d+)$/) ?? [];
    const chunk = Range ? input.subarray(Number(from), Number(to) + 1) : input;
    return {
      ContentLength: chunk.byteLength,
      Body: {
        transformToByteArray: async () => chunk,
        transformToWebStream: () => new Blob([new Uint8Array(chunk)]).stream(),
      },
    };
  });
}
// Inert headers exercise initial format screening only, not installation or file safety.
it.each([
  ["zip", "504b0304"],
  ["apk", "504b0304"],
  ["msix", "504b0304"],
  ["7z", "377abcaf271c"],
  ["rar", "526172211a0700"],
  ["tar.gz", "1f8b08"],
  ["appimage", "7f454c46000000004149"],
  ["deb", Buffer.from("!<arch>\ndebian-binary").toString("hex")],
  ["rpm", "edabeedb"],
  ["pkg", "78617221"],
  ["exe", "4d5a"],
  ["msi", "d0cf11e0a1b11ae1"],
  ["dmg", "6b6f6c79"],
])("checks a %s header and rejects unrelated content", async (ext, hex) => {
  const mime = uploadType("qa." + ext)!.mime;
  const bytes = Buffer.alloc(2048);
  Buffer.from(hex, "hex").copy(bytes, ext === "dmg" ? bytes.length - 512 : 0);
  mockRead(bytes);
  expect(await verifyR2Format("fixture", bytes.length, mime)).toBe(true);
  mockRead(Buffer.alloc(bytes.length));
  expect(await verifyR2Format("fixture", bytes.length, mime)).toBe(false);
});
it("rejects both truncated and oversized objects even if the digest matches", async () => {
  const bytes = Buffer.from("studio-test");
  mockRead(bytes);
  const sha = createHash("sha256").update(bytes).digest("hex");
  expect(await verifyR2Digest("fixture", bytes.length, sha)).toBe(true);
  for (const size of [bytes.length - 1, bytes.length + 1])
    expect(await verifyR2Digest("fixture", size, sha)).toBe(false);
  expect(await verifyR2Digest("fixture", bytes.length, "a".repeat(64))).toBe(false);
});
it("unfilled drafts may be restored locally but cannot be saved on the server", () => {
  const draft = {
    slug: "",
    project_type: "desktop",
    lifecycle: "unknown",
    publication_status: "draft",
    featured: false,
    open_source: null,
    position: 0,
    year: null,
    categories: [],
    technologies: [],
    translations: [
      { locale: "ro", title: "", summary: "", description: "md:\n**QA**", features: [], specifications: {} },
    ],
    links: [],
    media: [],
  };
  expect(localDraft.safeParse(draft).success).toBe(true);
  expect(localDraft.safeParse({ ...draft, publication_status: "published" }).success).toBe(false);
  expect(projectInput.safeParse(draft).success).toBe(false);
});
