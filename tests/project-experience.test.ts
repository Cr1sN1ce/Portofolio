import {describe,expect,it} from "vitest";
import type {Release, ReleaseAsset} from "@/content/data";
import {defaultLayout,formatReleaseTitle,preferredRelease,suggestedAsset,visitorOS} from "@/lib/project-experience";
import {feedbackInput} from "@/lib/project-feedback";
const asset=(os:string,architecture:string,distribution="installer"):ReleaseAsset=>({id:os+architecture,os,architecture,distribution,source:"external",portable:distribution==="portable",signature_info:null,format:"zip",bytes:1000,sha256:"",url:"https://example.com/file.zip"});
const rel=(version:string,channel:Release["channel"], assets:ReleaseAsset[],recommended=false):Release=>({version,channel,assets,recommended,released_on:"2026-12-01",notes:"",notes_locale:null});
describe("3.2 product presentation",()=>{
  it("chooses an available stable release over beta and ignores empty releases",()=>{
    const ready=rel("1.2.0","stable",[asset("windows","x64")]);
    expect(preferredRelease([rel("2.0","beta",ready.assets),rel("1.3","stable",[]),ready])).toBe(ready);
    const explicitlyPreferred=rel("2.0","beta",ready.assets,true);
    expect(preferredRelease([explicitlyPreferred,ready])).toBe(explicitlyPreferred);
  });
  it("recognizes OS without guessing at iPad or ChromeOS; never selects a conflicting architecture",()=>{
    expect(visitorOS("Linux; Android 14")).toBe("android");
    expect(visitorOS("X11; CrOS x86_64")).toBeUndefined();
    expect(visitorOS("Macintosh; Intel Mac OS X; Mobile/15E148")).toBeUndefined();
    const a=[asset("linux","arm64"),asset("linux","x64"),asset("windows","x64")];
    expect(suggestedAsset(a,"linux")).toBeUndefined();
    expect(suggestedAsset(a,"linux","x64")).toBe(a[1]);
    expect(suggestedAsset(a,"windows","arm64")).toBeUndefined();
  });
  it("deduplicates release versions and uses reasonable templates for existing records",()=>{
    expect(formatReleaseTitle({...rel("1.2.0","stable",[]),title:"N1ceOS v1.2.0"})).toBe("N1ceOS v1.2.0");
    expect(formatReleaseTitle({...rel("1.2.0","stable",[]),title:"N1ceOS 11.2.0"})).toBe("N1ceOS 11.2.0 · 1.2.0");
    expect(defaultLayout("developer-tools")).toBe("software");
    expect(defaultLayout("web")).toBe("web");
    expect(defaultLayout("design")).toBe("case-study");
  });
  it("allows anonymous feedback but validates category, identity key and message boundaries",()=>{
    const draft={project:"n1ce-os",kind:"installation",name:"",email:"",subject:"Install fails",message:"The installer does not open.",requestKey:"7229b15b-e5c7-4665-874c-e5c50852a82b"};
    expect(feedbackInput.safeParse(draft).success).toBe(true);
    expect(feedbackInput.safeParse({...draft,email:"bad@address"}).success).toBe(false);
    expect(feedbackInput.safeParse({...draft,kind:"unknown"}).success).toBe(false);
    expect(feedbackInput.safeParse({...draft,message:"a".repeat(4001)}).success).toBe(false);
  });
});
