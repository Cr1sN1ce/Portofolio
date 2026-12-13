import { afterEach, describe, expect, it, vi } from "vitest";
import { filterProjects } from "@/content/catalog-filter";
import { getCatalog, getTranslation, legacyProjects } from "@/content/data";
import { GET as legacyRoute } from "@/app/AC-Pages/project.html/route";
import { assetHref, safeUrl } from "@/lib/urls";
import { supabaseConfig } from "@/lib/supabase/config";

afterEach(() => vi.unstubAllEnvs());

describe("legacy catalog", () => {
  it("preserves the 12 unique identifiers and original taxonomy", () => {
    expect(legacyProjects).toHaveLength(12);
    expect(new Set(legacyProjects.map(project => project.slug)).size).toBe(12);
    expect(Object.fromEntries(["desktop", "web", "design"].map(category =>
      [category, legacyProjects.filter(project => project.categories.some(item => item.slug === category)).length],
    ))).toEqual({ desktop: 6, web: 2, design: 4 });
    expect(legacyProjects.every(project => project.media.length === 0)).toBe(true);
  });

  it("combines category and technology search and falls back to the original translation", () => {
    const projects = filterProjects(legacyProjects, { category: "desktop", q: "  winFORMS " }, "en");
    expect(projects.map(project => project.slug)).toEqual(["language-binder", "time-manager", "app-binder"]);
    expect(getTranslation(projects[0], "ru").locale).toBe("ro");
    expect(filterProjects(legacyProjects, { featured: "1", category: "design" }, "en").map(project => project.slug)).toEqual(["n1ce-hotel"]);
  });

  it("keeps demo data out of the unconfigured production mode", async () => {
    vi.stubEnv("PORTFOLIO_MODE", "supabase");
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "");
    expect(await getCatalog()).toMatchObject({ available: false, demo: false, projects: [] });
    vi.stubEnv("PORTFOLIO_MODE", "demo");
    vi.stubEnv("SUPABASE_URL", "https://configured.example.test");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "test-key");
    expect(supabaseConfig()).toBeNull();
    expect(await getCatalog()).toMatchObject({ available: true, demo: true, projects: [
      ...legacyProjects, {slug:"n1ce-clicker"}, {slug:"n1ce-os",media:[{alt:"FurrOS"},{alt:"Chocolate OS"}]}
    ] });
  });

  it("redirects every legacy identifier and rejects missing records", async () => {
    vi.stubEnv("PORTFOLIO_MODE", "demo");
    for (const project of legacyProjects) {
      const response = await legacyRoute(new Request("https://example.test/AC-Pages/project.html?id=" + project.legacy_id + "&lang=ru"));
      expect(response.status).toBe(308);
      expect(response.headers.get("location")).toBe("/ru/projects/" + project.slug);
    }
    const response = await legacyRoute(new Request("https://example.test/AC-Pages/project.html?id=missing"));
    expect(response.status).toBe(404);
  });

  it("accepts web URLs and keeps preview parameters scoped to local media", () => {
    expect(safeUrl("https://example.test")).toBe("https://example.test/");
    expect(safeUrl("ftp://example.test")).toBeUndefined();
    expect(safeUrl("https://name:password@example.test")).toBeUndefined();
    expect(assetHref("/api/media/id/asset.png", true)).toBe("/api/media/id/asset.png?preview=1");
    expect(assetHref("https://example.test/asset.png", true)).toBe("https://example.test/asset.png");
  });
});
