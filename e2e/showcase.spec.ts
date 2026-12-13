import { test, expect } from "@playwright/test";

test("showcase demos, keyboard navigation and localized project link", async ({page},info) => {
  test.setTimeout(60000);
  await page.goto("/en");
  const show = page.getByRole("region",{name:"Selected projects"});
  const supportsGL=await page.evaluate(()=>!!document.createElement("canvas").getContext("webgl2"));
  if(supportsGL) await expect(show.locator("canvas.show-gl")).toHaveAttribute("data-ready","true",{timeout:15000});
  const capture = async (name:string) => {
    await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
    await expect.poll(()=>show.locator(".model").evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.playState==="running").length),{timeout:10000}).toBe(0);
    const lines = await show.getByRole("heading").evaluate(el =>
      Math.round(el.clientHeight / parseFloat(getComputedStyle(el).lineHeight)));
    expect(lines).toBeLessThanOrEqual(2);
    if(supportsGL){
      await expect(show.locator("canvas.show-gl")).toHaveAttribute("data-ready","true");
      await expect(show.locator(".model .object")).toBeHidden();
    }
    await page.screenshot({path:info.outputPath(name+".png"),animations:"disabled"});
  };
  const demo = show.locator(".show-actions button");
  await expect(show.getByRole("heading")).toHaveText("File Organizer");
  await expect.poll(() => show.locator(".model img").first().evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await capture("showcase");
  await demo.click();
  await expect(show.locator(".show-result")).toContainText("4 files sorted");
  await capture("sorted");
  await demo.click();
  await show.locator(".arrows button").last().press("Enter");
  await expect(show.getByRole("heading")).toHaveText("N1ceClicker");
  await show.locator(".model").click();
  await expect(show.locator(".model .cap.pressed")).toHaveText("2×");
  await expect(show.locator(".show-result")).toHaveText("Clicks · 2");
  await capture("keys");
  await show.getByRole("button",{name:"N1ceOS",exact:true}).click();
  await expect(show.locator(".model .notebook img")).toHaveCount(2);
  await capture("laptops");
  await demo.click();
  await expect(show.locator(".show-result")).toHaveText("FurrOS");
  await demo.click();
  await expect(show.locator(".show-result")).toHaveText("Chocolate OS");
  await show.getByRole("link").click();
  await expect(page).toHaveURL(/\/en\/projects\/n1ce-os$/);
});

test("reduced motion keeps sorting usable", async ({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/ru");
  await page.locator(".show-actions button").click();
  await expect(page.locator(".sheet").first()).toHaveCSS("animation-name","none");
  await expect(page.locator(".show-result")).toContainText("4 файла");
});
