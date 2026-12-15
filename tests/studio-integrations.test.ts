import { it, expect, vi, beforeEach, afterEach } from "vitest";
import { announce, syncGithub } from "@/app/admin/studio-actions";
const state = vi.hoisted(() => ({ from: vi.fn(), sync: vi.fn(), delivery: vi.fn(), claim: vi.fn() }));
vi.mock("@/lib/supabase/owner", () => ({ checkMutation: async () => ({ from: state.from }) }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw Error(url);
  },
}));
vi.mock("next/cache", () => ({ updateTag: vi.fn(), revalidatePath: vi.fn() }));
const id = crypto.randomUUID();
function form() {
  const f = new FormData();
  f.set("id", id);
  f.set("release", id);
  f.set("confirmation", "send");
  f.set("channel", "@test_news");
  return f;
}
beforeEach(() => {
  vi.resetAllMocks();
  state.from.mockImplementation((name: string) => {
    const rows: Record<string, unknown> = {
      projects: { slug: "example", project_links: [{ kind: "telegram", url: "https://t.me/test_news" }] },
      project_releases: { channel: "stable", project_id: id, notes: "Change", version: "1" },
      project_links: { url: "https://github.com/Example/Example" },
    };
    return {
      select() {
        return this;
      },
      eq() {
        return this;
      },
      limit() {
        return this;
      },
      async single() {
        return { data: rows[name] };
      },
      async maybeSingle() {
        return { data: rows[name] };
      },
      upsert: state.sync,
      insert: state.claim,
      update: (value: unknown) => ({ match: () => state.delivery(value) }),
    };
  });
  vi.stubGlobal("fetch", vi.fn());
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "fixture");
  vi.stubEnv("VERCEL_ENV", "production");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("blocks Preview traffic before loading the release", async () => {
  vi.stubEnv("VERCEL_ENV", "preview");
  await expect(announce(form())).rejects.toThrow("blocked");
  expect(state.from).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
});
it("claims a delivery once and never retries ambiguous responses", async () => {
  state.claim.mockResolvedValueOnce({ error: null }).mockResolvedValue({ error: { code: "23505" } });
  vi.mocked(fetch).mockRejectedValue(new Error("timeout"));
  await expect(announce(form())).rejects.toThrow("/studio/telegram");
  expect(state.delivery).toHaveBeenCalledWith(expect.objectContaining({ status: "unknown" }));
  await expect(announce(form())).rejects.toThrow("blocked");
  expect(fetch).toHaveBeenCalledOnce();
});
it("records successful test delivery without real network", async () => {
  state.claim.mockResolvedValue({ error: null });
  vi.mocked(fetch).mockResolvedValue(Response.json({ ok: true }));
  await expect(announce(form())).rejects.toThrow("/studio/telegram");
  expect(state.delivery).toHaveBeenCalledWith(expect.objectContaining({ status: "sent" }));
});
it("reads only GitHub API metadata without redirects", async () => {
  state.sync.mockResolvedValue({ error: null });
  vi.mocked(fetch).mockImplementation(async () =>
    Response.json({ tag_name: "v3", body: "Notes", name: "README.md" }),
  );
  await expect(syncGithub(form())).rejects.toThrow("saved");
  expect(state.sync).toHaveBeenCalledWith(
    expect.objectContaining({
      project_id: id,
      metadata: expect.objectContaining({ release: expect.objectContaining({ version: "v3" }) }),
    }),
  );
  expect(fetch).toHaveBeenCalledTimes(3);
  for (const [url, init] of vi.mocked(fetch).mock.calls) {
    expect(new URL(String(url)).origin).toBe("https://api.github.com");
    expect(init?.redirect).toBe("error");
  }
});
