import {expect,test} from "@playwright/test";

test("N1ceOS overview and active gallery work in both viewport sizes",async({page},info)=>{
  await page.goto("/en/projects/n1ce-os");
  await expect(page.getByRole("heading",{name:"N1ceOS",exact:true})).toBeVisible();
  await expect(page.getByRole("link",{name:"Releases",exact:true})).toHaveCount(0);
  await expect(page.getByRole("link",{name:"Follow on Telegram"})).toHaveCount(0);
  await expect(page.getByRole("link",{name:"Gallery",exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>window.innerWidth));
  await page.screenshot({path:info.outputPath("n1ceos-overview.png"),animations:"disabled",fullPage:true});
  await page.getByRole("link",{name:"Gallery",exact:true}).click();
  await expect(page).toHaveURL(/#gallery$/);
  await expect(page.getByRole("heading",{name:"Gallery",exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Next",exact:true}).click();
  await expect(page.getByText("2 / 2",{exact:true})).toBeVisible();
  const activeImage=page.locator(".gallery-slide:not([inert]) img").first();
  await activeImage.scrollIntoViewIfNeeded();
  await expect.poll(()=>activeImage.evaluate(el=>{
    const image=el as HTMLImageElement;
    const frame=image.closest(".gallery-viewport")!.getBoundingClientRect();
    return image.complete && image.naturalWidth>0 && Math.abs(image.getBoundingClientRect().left-frame.left)<2;
  })).toBe(true);
  await page.screenshot({path:info.outputPath("n1ceos-gallery.png"),animations:"disabled",fullPage:true});
  await page.getByRole("button",{name:"Enlarge",exact:true}).click();
  await expect(page.getByRole("button",{name:"Close",exact:true})).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button",{name:"Close",exact:true})).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading",{name:"Gallery",exact:true})).toBeVisible();
});

test("project gallery deep links are localized in Romanian and Russian",async({page})=>{
  for(const [path,name] of [["/ru/projects/n1ce-os","Галерея"],["/projects/n1ce-os","Galerie"]]){
    await page.goto(path+"#gallery");
    await expect(page.getByRole("heading",{name,exact:true})).toBeVisible();
  }
});
