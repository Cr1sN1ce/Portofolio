import { readFileSync } from "node:fs";
import { it, expect, vi } from "vitest";
import { repository, channel, validLink, releaseText } from "@/lib/studio-links";
import { uploadType } from "@/lib/media-upload";
import { releaseInput } from "@/lib/admin-schema";
import { bulkProjects } from "@/app/admin/bulk";
import { announce, postNews, syncGithub } from "@/app/admin/studio-actions";
import { lookup } from "@/app/admin/lookup";
import { POST } from "@/app/api/events/route";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/owner", () => {
  const deny = async () => {
    throw Error("denied");
  };
  return { checkMutation: deny, requireOwner: deny };
});
vi.mock("@/lib/studio-count", () => ({ countEvent: vi.fn() }));
it("restricts public source and announcement hosts", () => {
  expect(repository("https://github.com/Org/App")).toBe("Org/App");
  expect(channel("https://t.me/News_99")).toBe("@news_99");
  for (const input of [
    "javascript:alert(1)",
    "https://github.com.evil.test/a/b",
    "https://user@github.com/a/b",
    "https://github.com/a/b?x=1",
    "https://github.com/user/repo/other",
  ])
    expect(repository(input)).toBeUndefined();
  expect(validLink("telegram", "https://t.me.evil.test/hello")).toBe(false);
  expect(validLink("github", "http://github.com/a/b")).toBe(false);
  expect(releaseText("app", "1", "beta", "notes")).not.toContain("github.com");
});
it.each(["msix", "tar.gz", "pkg", "deb", "rpm", "AppImage", "apk", "exe", "zip", "7z", "msi", "dmg"])(
  "downloads %s as binary",
  (ext) => {
    expect(uploadType("app." + ext)).toMatchObject({ kind: "installer", contentType: "application/octet-stream" });
  },
);
it.each(["alpha", "rc", "stable", "beta"])("supports %s releases", (channel) => {
  expect(
    releaseInput.safeParse({
      project_id: crypto.randomUUID(),
      version: "1",
      channel,
      notes: "",
      released_on: "2026-12-01",
      assets: [],
    }).success,
  ).toBe(true);
});
it("guards new server operations independently", async () => {
  for (const fn of [
    () => lookup("read"),
    () => bulkProjects([], "draft"),
    () => announce(new FormData()),
    () => syncGithub(new FormData()),
    () => postNews(new FormData()),
  ])
    await expect(fn()).rejects.toThrow("denied");
});
it("does not accept cross-origin counters or client download events", async () => {
  const url = "https://example.test/api/events";
  expect((await POST(new Request(url, { method: "POST" }))).status).toBe(403);
  const headers = {
    "Content-Type": "application/json",
    "content-length": "63",
    "sec-fetch-site": "same-origin",
    origin: "https://example.test",
  };
  for (const kind of ["view", "download", "cv", "unrecognized"]) {
    const response = await POST(
      new Request(url, { method: "POST", headers, body: JSON.stringify({ kind, id: crypto.randomUUID() }) }),
    );
    expect(response.status).toBe(kind === "view" ? 204 : 400);
  }
});

it.each(["activity", "github", "media", "notifications", "telegram", "updates"])(
  "requires explicit form button types on the %s server page",
  (page) => {
    // Base UI defaults to type="button", which silently disables native submit.
    const source = readFileSync("src/app/admin/(owner)/" + page + "/page.tsx", "utf8");
    const buttons = source.match(/<Button\b[^>]*>/g) ?? [];
    expect(buttons.some((tag) => tag.includes('type="submit"'))).toBe(true);
    for (const tag of buttons) expect(tag).toMatch(/\btype="(?:button|submit|reset)"/);
  },
);
