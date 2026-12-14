import { expect, test } from "@playwright/test";

test("home renders the real portrait and fits the viewport", async ({ page }, testInfo) => {
  await page.goto("/en");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Software for");
  const portrait = page.getByRole("img", { name: "Cr1s N1ce" });
  await expect(portrait).toBeVisible();
  await expect.poll(() => portrait.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: testInfo.outputPath("home.png"), fullPage: true, animations: "disabled" });
});

test("catalog filters, opens a detail and handles missing projects", async ({ page, request }) => {
  await page.goto("/en/projects");
  await page.getByRole("searchbox", { name: "Search projects" }).fill("WinForms");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/q=WinForms/);
  await expect(page.getByText("Projects · 3")).toBeVisible();
  await page.getByRole("heading", { name: "Language Binder" }).getByRole("link").click();
  await expect(page.getByRole("heading", { level: 1, name: "Language Binder" })).toBeVisible();
  expect((await request.get("/en/projects/no-project")).status()).toBe(404);
});

test("legacy links keep their locale and CMS rejects guests", async ({ request }) => {
  const legacy = await request.get("/AC-Pages/project.html?id=language-binder&lang=ru", { maxRedirects: 0 });
  expect(legacy.status()).toBe(308);
  expect(legacy.headers().location).toBe("/ru/projects/language-binder");
  for (const path of ["/admin","/admin/login","/admin/mfa","/admin/projects","/studio/login"]) {
    const admin = await request.get(path,{maxRedirects:0});
    expect(admin.status()).toBe(404);
    expect(admin.headers().location).toBeUndefined();
  }
});

test("catalog supports category, alphabetical ordering and list layout", async ({ page }) => {
  await page.goto("/en/projects");
  await page.getByLabel("Categories").selectOption("desktop");
  await page.getByRole("combobox", { name: "Sort", exact: true }).selectOption("title");
  await page.getByLabel("Layout").selectOption("list");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("Projects · 8")).toBeVisible();
  const list = page.locator(".project-list");
  await expect(list.getByRole("heading").first()).toHaveText("App Binder");
});

test("language, theme and navigation remain usable with the keyboard", async ({ page }) => {
  await page.goto("/en");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  const theme = page.getByRole("button", { name: "Toggle theme" });
  await theme.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("combobox", { name: "Language", exact: true }).selectOption("ru");
  await expect(page.locator("html")).toHaveAttribute("lang","ru");
  await page.getByRole("navigation").getByRole("link",{name:"Проекты"}).click();
  await expect(page).toHaveURL(/\/ru\/projects$/);
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("acceptance viewport matrix", async ({ page }, info) => {
  test.setTimeout(180_000);
  const sizes = info.project.name === "mobile" ? [[390,844],[360,800]] : [[1920,1080],[1440,900],[1280,720],[768,1024]];
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height});
    for (const [locale, prefix] of [["ro",""],["en","/en"],["ru","/ru"]]) {
      for (const route of ["/","/projects","/projects/language-binder","/about","/contact"]) {
        await page.goto(prefix + route);
        await expect(page.locator("html")).toHaveAttribute("lang",locale);
        await expect(page.getByRole("heading",{level:1})).toBeVisible();
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
      }
    }
    await page.goto("/en");
    await page.screenshot({ path: info.outputPath(`home-${width}x${height}.png`), fullPage:true, animations:"disabled" });
    await page.getByRole("button", {name:"Toggle theme"}).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.screenshot({ path: info.outputPath(`home-${width}x${height}-dark.png`), fullPage:true, animations:"disabled" });
    await page.getByRole("button", {name:"Toggle theme"}).click();
  }
});

test("language switch preserves the project route and labels the complete fallback", async ({ page }) => {
  await page.goto("/en/projects/language-binder");
  await expect(page.getByRole("status")).toContainText("Translation unavailable");
  await expect(page.getByRole("heading",{name:"Language Binder"}).locator("..")).toHaveAttribute("lang","ro");
  await page.getByRole("combobox", { name: "Language", exact: true }).selectOption("ru");
  await expect(page).toHaveURL(/\/ru\/projects\/language-binder$/);
  await expect(page.getByRole("status")).toContainText("Перевод недоступен");
  await expect(page.getByRole("heading",{name:"Language Binder"})).toBeVisible();
  await page.getByLabel("Язык").selectOption("ro");
  await expect(page).toHaveURL(/\/projects\/language-binder$/);
  await expect(page.locator("html")).toHaveAttribute("lang","ro");
});

test("demo hides unavailable CV and installer actions", async ({ page, request }) => {
  await page.goto("/en");
  await expect(page.getByText("Download CV",{exact:true})).toHaveCount(0);
  await page.goto("/en/projects/language-binder");
  await expect(page.locator('a[href^="/downloads/"]')).toHaveCount(0);
  const unknown = await request.get("/downloads/cv/not-a-document",{maxRedirects:0});
  expect(unknown.status()).toBe(404);
  expect(unknown.headers()["cache-control"]).toContain("no-store");
});
