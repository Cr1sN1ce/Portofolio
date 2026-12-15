import { it, expect } from "vitest";
import { analyticsRange, changes, ranking } from "@/lib/studio-metrics";
import { telegramPhoto, releaseText } from "@/lib/studio-links";
const now = Date.parse("2026-12-15T21:00:00Z");
it("uses UTC, inclusive dates and an equal preceding period", () => {
  const range = analyticsRange("2026-12-01", "2026-12-07", null, now);
  expect(range.since).toBe("2026-11-24");
  expect(range.dates).toHaveLength(7);
  expect(analyticsRange("2026-02-30", "2026-03-02", null, now).dates).toHaveLength(30);
  expect(analyticsRange(null, null, "all", now).compare).toBe(false);
});
it("ranks release requests separately", () =>
  expect(
    ranking(
      [
        { subject: "a", hits: 2, kind: "download" },
        { subject: "b", hits: 4, kind: "download" },
        { subject: "a", hits: 3, kind: "download" },
        { subject: "b", hits: 7, kind: "view" },
      ],
      "download",
    ),
  ).toEqual([
    ["a", 5],
    ["b", 4],
  ]));
it("compares saved translations and media without losing removals", () =>
  expect(
    changes({ title: { ro: "a" }, media: [1] }, { title: { ro: "b" }, media: [] }).map((x) => x.path),
  ).toEqual(["title.ro", "media.0"]));
it("only uses managed cover images for a Telegram photo", () => {
  const cover = {
    id: "abcde000-0000-4000-8000-100000000000",
    object_path: "assets/one/asset.jpg",
    mime: "image/jpeg",
    bytes: 4512,
    kind: "image",
  };
  expect(telegramPhoto(cover)).toContain("/api/media/");
  expect(telegramPhoto({ ...cover, mime: "image/svg+xml" })).toBeUndefined();
  expect(telegramPhoto({ ...cover, bytes: 5000001 })).toBeUndefined();
  expect(releaseText("app", "1", "beta", "notes", undefined, true)).not.toContain("notes");
});
