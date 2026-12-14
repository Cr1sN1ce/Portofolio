import {afterEach,expect,it,vi} from "vitest";
import {ownerEntry} from "@/lib/owner-entry";
import {supabaseConfig} from "@/lib/supabase/config";
import * as content from "@/app/admin/content-actions";
import * as cv from "@/app/admin/cv-actions";
import * as editor from "@/app/admin/editor-actions";
import * as release from "@/app/admin/release-actions";
import * as media from "@/app/admin/media-actions";

const guards=vi.hoisted(()=>({
  deny:vi.fn(async()=>{throw new Error("denied")}),
  storage:vi.fn(()=>{throw new Error("privileged call")})
}));
vi.mock("server-only",()=>({}));
vi.mock("@/lib/supabase/owner",()=>({requireOwner:guards.deny,checkMutation:guards.deny}));
vi.mock("@/lib/supabase/storage-admin",()=>({storageAdmin:guards.storage}));
vi.mock("@/lib/r2",()=>({r2:guards.storage}));
afterEach(()=>{vi.unstubAllEnvs();vi.clearAllMocks()});

it("does not default to a public or malformed entry",()=>{
  for(const value of ["","/admin","/studio","/bad/path","/short","https://example.org/","/"+"/".repeat(40)]){
    vi.stubEnv("OWNER_ENTRY_PATH",value);
    expect(ownerEntry()).toBeNull();
  }
  const path="/"+crypto.randomUUID();
  vi.stubEnv("OWNER_ENTRY_PATH",path);
  expect(ownerEntry()).toBe(path);
});

it("rejects inherited Supabase settings on preview",()=>{
  vi.stubEnv("VERCEL_ENV","preview");
  vi.stubEnv("PORTFOLIO_MODE","supabase");
  vi.stubEnv("SUPABASE_URL","https://example.supabase.co");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY","sb_publishable_fixture");
  vi.stubEnv("PREVIEW_SUPABASE_URL","https://test.supabase.co");
  expect(supabaseConfig()).toBeNull();
});

const id=crypto.randomUUID(), form=new FormData();
const actions={
  savePage:()=>content.savePage(form),saveSettings:()=>content.saveSettings(form),
  savePortrait:()=>content.savePortrait(form),updateMessageStatus:()=>content.updateMessageStatus(id,form),
  deleteMessage:()=>content.deleteMessage(id,form),saveCv:()=>cv.saveCv(null,form),deleteCv:()=>cv.deleteCv(id,form),
  saveProject:()=>editor.saveProject({}),deleteProject:()=>editor.deleteProject(id,"",form),addCategory:()=>editor.addCategory(form),
  saveRelease:()=>release.saveRelease({}),deleteRelease:()=>release.deleteRelease(id,form),
  prepareMediaUpload:()=>media.prepareMediaUpload({id,name:"test.zip",bytes:1,alt:"",poster:"",digest:"a".repeat(64)}),
  signMediaPart:()=>media.signMediaPart(id,1,""),finalizeMediaUpload:()=>media.finalizeMediaUpload(id),
  discardMediaUpload:()=>media.discardMediaUpload(id),cleanExpiredUploads:()=>media.cleanExpiredUploads(),
  registerExternalMedia:()=>media.registerExternalMedia(form),deleteMedia:()=>media.deleteMedia(id)
};
for(const [name,invoke] of Object.entries(actions)){
  it(name+" checks server authorization before storage",async()=>{
    const result=await invoke().catch((error:Error)=>({error:error.message}));
    expect(guards.deny).toHaveBeenCalledOnce();
    expect(guards.storage).not.toHaveBeenCalled();
    expect(result).toHaveProperty("error");
  });
}

it("pins Vercel environments to their own Supabase hosts",()=>{
  vi.stubEnv("PORTFOLIO_MODE","supabase");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY","sb_publishable_fixture");
  vi.stubEnv("PREVIEW_SUPABASE_PUBLISHABLE_KEY","sb_publishable_fixture");
  const test="https://uggozkzubhavsoarpdik.supabase.co";
  const live="https://jkikuawzwmkkpbgmsjlx.supabase.co";
  for (const [scope,key,allowed,other] of [
    ["production","SUPABASE_URL",live,test],
    ["preview","PREVIEW_SUPABASE_URL",test,live],
  ]) {
    vi.stubEnv("VERCEL_ENV",scope);
    vi.stubEnv(key,other);
    expect(supabaseConfig()).toBeNull();
    vi.stubEnv(key,allowed);
    expect(supabaseConfig()?.url).toBe(allowed);
  }
});
