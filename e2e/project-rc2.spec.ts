import {expect, test} from "@playwright/test";
import {resolve} from "node:path";

const layouts=[
  ["software","RC2 Test Software"],
  ["web","RC2 Test Web Project"],
  ["extension","RC2 Test Browser Extension"],
  ["case-study","RC2 Test Case Study"],
] as const;

for(const [layout,title] of layouts) {
  test(`RC2 ${layout} template: visible actions, layout, color modes`,async({page},info)=>{
    await page.goto(`/en/projects/qa-rc2-${layout}`);
    await expect(page.locator("article.product")).toHaveAttribute("data-layout",layout);
    await expect(page.getByRole("heading",{name:title,level:1})).toBeVisible();
    const actions=page.locator(".product-actions");
    for(const [name,color] of [["light",false],["dark",true]] as const) {
      if (color) await page.getByRole("button",{name:"Toggle theme"}).click();
      if(color) await expect(page.locator("html")).toHaveClass(/dark/);
      else await expect(page.locator("html")).not.toHaveClass(/dark/);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
      await page.screenshot({path:info.outputPath(`${layout}-${name}.png`),fullPage:true,animations:"disabled"});
    }
    if(layout === "software") {
      await expect(page.locator(".product-nav").getByRole("link",{name:"Releases",exact:true})).toBeVisible();
      await expect(actions.locator('a[href="#releases"],a[href^="/downloads/"]')).toHaveCount(1);
    } else {
      await expect(page.locator(".product-nav").getByRole("link",{name:"Releases",exact:true})).toHaveCount(0);
      await expect(actions.locator('a[href^="/downloads/"]')).toHaveCount(0);
    }
    if(layout === "extension") {
      await expect(actions.getByRole("link",{name:/Chrome Web Store/i})).toHaveAttribute("href",/^https:\/\/chromewebstore\.google\.com\//);
      await expect(actions.getByRole("link",{name:/Firefox Add-ons/i})).toHaveAttribute("href",/^https:\/\/addons\.mozilla\.org\//);
    }
    if(layout === "web") {
      await page.context().route("https://example.test/demo",route=>route.fulfill({body:"Local mocked demo"}));
      const [popup]=await Promise.all([
        page.waitForEvent("popup"),
        actions.locator('a[href="https://example.test/demo"]').click(),
      ]);
      await expect(popup.locator("body")).toContainText("Local mocked demo");
      await popup.close();
    }
    if(layout === "case-study") await expect(page.locator('.product-nav a[href="#requirements"]')).toHaveCount(0);
  });
}

test("RC2 structured content, sorted tabs, installation and roadmap",async({page})=>{
  await page.goto("/en/projects/qa-rc2-software");
  const nav=page.locator(".product-nav");
  expect(await nav.locator("a").evaluateAll(links=>links.slice(0,4).map(link=>link.getAttribute("href"))))
    .toEqual(["#overview","#roadmap","#features","#gallery"]);
  await nav.locator('a[href="#features"]').click();
  const features=page.locator("#features");
  await expect(features.getByText("First visible feature")).toBeVisible();
  await expect(features.getByText("Last visible feature")).toBeVisible();
  await expect(features.getByText("Hidden fixture feature")).toHaveCount(0);
  await expect(features.locator('a[href="https://example.test/feature"]')).toBeVisible();
  await nav.locator('a[href="#installation"]').click();
  await expect(page.locator("#installation")).toContainText("Windows fixture instructions.");
  await expect(page.locator("#installation")).toContainText("Linux fixture instructions.");
  await nav.locator('a[href="#roadmap"]').click();
  await expect(page.locator("#roadmap")).toContainText("Next fixture milestone");
  await expect(page.locator("#roadmap")).toContainText("2.0.0");
  await nav.locator('a[href="#faq"]').click();
  await page.locator("#faq summary").click();
  await expect(page.getByText("Test answer.")).toBeVisible();
});

test("RC2 local video fixture in gallery and keyboard close",async({page})=>{
  await page.route("**/showcase/qa-fixture.webm",route=>route.fulfill({
    path:resolve("e2e/fixtures/project-media-demo.webm"),contentType:"video/webm",
  }));
  await page.goto("/en/projects/qa-rc2-software#gallery");
  const gallery=page.locator("#gallery");
  await expect(gallery).toBeVisible();
  const thumb=gallery.locator(".gallery-thumbs button").last();
  await thumb.click();
  const video=gallery.locator("video");
  await expect(video).toBeVisible();
  await video.evaluate(v=>(v as HTMLVideoElement).load());
  await expect.poll(()=>video.evaluate(v=>(v as HTMLVideoElement).readyState)).toBeGreaterThanOrEqual(1);
  await gallery.getByRole("button",{name:"Enlarge",exact:true}).click();
  const close=page.getByRole("button",{name:"Close",exact:true});
  await expect(close).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(close).toHaveCount(0);
});

test("RC2 releases: manual installer choices, filter, historical permalink and checksum copy",async({page,request},info)=>{
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,"share",{configurable:true,value:undefined});
    Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async(value:string)=>{
      document.documentElement.dataset.testCopied=value;
    }}});
  });
  await page.goto("/en/projects/qa-rc2-software#releases");
  await page.locator(".product-share button").click();
  await expect(page.locator("html")).toHaveAttribute("data-test-copied",/\/en\/projects\/qa-rc2-software$/);
  const releases=page.locator("#releases");
  await expect(releases).toBeVisible();
  const latest=releases.locator(".product-latest");
  await expect(latest.locator('a[href="/downloads/8f2199c7-d7db-4ade-a8c4-e9587cd81f22"]')).toBeVisible();
  await expect(latest.locator('a[href="/downloads/f69075ec-112c-4f93-b029-f4cac6d6a508"]')).toBeVisible();
  const protectedRoute=await request.get("/downloads/8f2199c7-d7db-4ade-a8c4-e9587cd81f22", {maxRedirects:0});
  expect(protectedRoute.status()).toBe(503); // demo lacks credentials; no real file or redirect
  expect(protectedRoute.headers()["cache-control"]).toContain("no-store");
  const checksumDetails=latest.locator("details").first();
  await checksumDetails.locator("summary").click();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await checksumDetails.getByRole("button",{name:"Copy SHA-256"}).click();
  await expect(page.locator("html")).toHaveAttribute("data-test-copied","0123456789abcdef".repeat(4));
  await latest.getByRole("button",{name:"Copy release link"}).click();
  await expect(page.locator("html")).toHaveAttribute("data-test-copied",/#releases\/1\.2\.0$/);
  await page.getByRole("combobox",{name:"Channel",exact:true}).selectOption("beta");
  await page.getByRole("combobox",{name:"Platform",exact:true}).selectOption("linux");
  const historical=releases.locator(".product-history details.release").first();
  const releaseSummary=historical.locator(":scope > summary");
  await releaseSummary.click();
  await expect(historical.getByText("Historical beta notes")).toBeVisible();
  await expect(historical.getByRole("link",{name:"Release permalink"})).toHaveAttribute("href","#releases/1.1.0-beta.1");
  await releaseSummary.click();
  await expect(historical).not.toHaveAttribute("open","");
  await page.goto("/en/projects/qa-rc2-software#releases/1.1.0-beta.1");
  await expect(historical).toHaveAttribute("open","");
  await expect(historical.getByText("Historical beta notes")).toBeVisible();
  await page.screenshot({path:info.outputPath("software-release-center.png"),fullPage:true,animations:"disabled"});
});
