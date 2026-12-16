import {describe,expect,it} from "vitest";
import {extensionStoreUrl,moveProjectItem,orderProjectSections,projectContentSchema} from "@/lib/project-content";
import {localDraft, projectInput} from "@/lib/admin-schema";

describe("project structured content",()=>{
  const id="abcdefghijklmnopabcdefghijklmnop";
  it("requires a canonical HTTPS listing and strips search/hash",()=>{
    expect(extensionStoreUrl("chrome",`https://chromewebstore.google.com/detail/my-extension/${id}?redirect=1#more`))
      .toBe(`https://chromewebstore.google.com/detail/my-extension/${id}`);
    expect(extensionStoreUrl("firefox","https://addons.mozilla.org/ro/firefox/addon/atelier/"))
      .toBe("https://addons.mozilla.org/ro/firefox/addon/atelier/");
    expect(extensionStoreUrl("edge",`https://microsoftedge.microsoft.com/addons/detail/title/${id}`))
      .toBe(`https://microsoftedge.microsoft.com/addons/detail/title/${id}`);
    expect(extensionStoreUrl("opera","https://addons.opera.com/en/extensions/details/one/"))
      .toBe("https://addons.opera.com/en/extensions/details/one/");
    expect(extensionStoreUrl("safari","https://apps.apple.com/us/app/one/id1234567890"))
      .toBe("https://apps.apple.com/us/app/one/id1234567890");
  });
  it("rejects non-store hosts, userinfo, arbitrary paths, origin mismatch and HTTP",()=>{
    const urls=[
      `https://chromewebstore.google.com.bad.example/detail/x/${id}`,
      `https://bad.example@chromewebstore.google.com/detail/x/${id}`,
      "https://chromewebstore.google.com/search/extensions",
      `http://chromewebstore.google.com/detail/x/${id}`,
      `https://chromewebstore.google.com:444/detail/x/${id}`,
    ];
    for(const url of urls) {
      expect(extensionStoreUrl("chrome",url)).toBeUndefined();
      expect(projectContentSchema.safeParse({extensionStores:{chrome:url}}).success).toBe(false);
    }
    expect(extensionStoreUrl("chrome","https://addons.mozilla.org/ro/firefox/addon/atelier/")).toBeUndefined();
  });
  it("validates the structured draft, duplicate guides and duplicate sections",()=>{
    const localized={
      keyFeatures:[{title:"Export",description:"Produce clean files",icon:"zap",url:"https://example.com/guide",visible:true}],
      installationGuides:[{platform:"windows",body:"Use the Windows installer."}],
      roadmapEntries:[{title:"Updater",description:"",status:"planned",targetVersion:"3.3.0"}],
      sectionOrder:["gallery","roadmap"],
      extensionStores:{firefox:"https://addons.mozilla.org/en-US/firefox/addon/atelier/"},
    };
    const projects=projectInput.shape.translations;
    const translation={locale:"en",title:"Demo",summary:"Summary",description:"Description",features:[],specifications:{},localized};
    expect(projects.parse([translation])[0].localized).toEqual(localized);
    expect(projectContentSchema.safeParse({installationGuides:[...localized.installationGuides,...localized.installationGuides]}).success).toBe(false);
    expect(projectContentSchema.safeParse({sectionOrder:["gallery","gallery"]}).success).toBe(false);
    expect(projectContentSchema.safeParse({keyFeatures:[{...localized.keyFeatures[0],url:"javascript:alert(0)"}]}).success).toBe(false);
  });
  it("recovers an unfinished browser draft without accepting it for writes",()=>{
    const translation={locale:"en",title:"Demo",summary:"Summary",description:"Description",features:[],specifications:{},
      localized:{keyFeatures:[{title:"",description:"Work in progress",icon:"sparkles",url:"https://",visible:true}]}};
    expect(localDraft.shape.translations.safeParse([translation]).success).toBe(true);
    expect(projectInput.shape.translations.safeParse([translation]).success).toBe(false);
  });
  it("always leads with overview and keeps unranked existing sections in original order",()=>{
    const sections=["overview","gallery","faq","releases","roadmap"].map(id=>({id}));
    expect(orderProjectSections(sections,["roadmap","releases","installation"]).map(section=>section.id))
      .toEqual(["overview","roadmap","releases","gallery","faq"]);
    expect(moveProjectItem([1,2,3],0,2)).toEqual([2,3,1]);
    expect(moveProjectItem([1,2,3],0,-1)).toEqual([1,2,3]);
  });
});

it("recovers unchecked sections only in RC2 local drafts",()=>{
  const draft=localDraft.shape.translations.element.shape.localized;
  const write=projectInput.shape.translations.element.shape.localized;
  expect(draft.parse({hiddenSections:false})).toEqual({hiddenSections:[]});
  expect(write.safeParse({hiddenSections:false}).success).toBe(false);
  expect(write.parse({hiddenSections:[]})).toEqual({hiddenSections:[]});
  expect(write.safeParse({hiddenSections:["unknown"]}).success).toBe(false);
});
